import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import bcrypt from "bcryptjs";
import { getTokenUser } from "@/lib/tokens";
import { isNonEmptyString, parseJsonBody } from "@/lib/validation";

// Check the link and show who the invitation is for without using it up.
export const GET = async (request: NextRequest) => {
  try {
    const searchParams = request.nextUrl.searchParams;

    const inviteString = searchParams.get("invite");

    if (!isNonEmptyString(inviteString))
      return NextResponse.json(
        { message: "Please provide an invite string" },
        { status: 400 },
      );

    const inviteToken = await prisma.inviteToken.findUnique({
      where: { token: inviteString },
      include: { user: { select: { firstname: true, lastname: true } } },
    });

    if (!inviteToken)
      return NextResponse.json(
        { message: "Invalid invite token provided" },
        { status: 400 },
      );

    if (inviteToken.used) {
      return NextResponse.json(
        { message: "Invite token has already been used" },
        { status: 400 },
      );
    }

    if (inviteToken.expiresAt < new Date()) {
      return NextResponse.json(
        { message: "Invite token has expired" },
        { status: 400 },
      );
    }

    return NextResponse.json(
      {
        firstname: inviteToken.user.firstname,
        lastname: inviteToken.user.lastname,
      },
      { status: 200 },
    );
  } catch (e) {
    console.error("Failed to retrieve invitation", e);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
};

// Accept the invitation and join the restaurant.
export const POST = async (request: NextRequest) => {
  let passwordHash: string | null = null;

  try {
    const body = await parseJsonBody(request);

    if (!body)
      return NextResponse.json(
        { message: "Invalid request body" },
        { status: 400 },
      );

    const { password, inviteString } = body;

    if (!isNonEmptyString(inviteString))
      return NextResponse.json(
        { message: "Please provide an invite string" },
        { status: 400 },
      );

    const inviteToken = await prisma.inviteToken.findUnique({
      where: { token: inviteString },
    });

    if (!inviteToken)
      return NextResponse.json(
        { message: "Invalid invite token provided" },
        { status: 400 },
      );

    if (inviteToken.used) {
      return NextResponse.json(
        { message: "Invite token has already been used" },
        { status: 400 },
      );
    }

    if (inviteToken.expiresAt < new Date()) {
      return NextResponse.json(
        { message: "Invite token has expired" },
        { status: 400 },
      );
    }

    const user = await prisma.user.findUnique({
      where: { id: inviteToken.userId },
    });

    if (!user)
      return NextResponse.json({ message: "User not found" }, { status: 404 });

    // Someone setting up an account for the first time needs a password.
    if (!user.passwordHash) {
      if (!isNonEmptyString(password))
        return NextResponse.json(
          { message: "Password not provided" },
          { status: 400 },
        );

      passwordHash = await bcrypt.hash(password, 10);
    } else {
      // For an existing account, the person signed in must match the invite.
      const authenticatedUser = getTokenUser(request);

      if (!authenticatedUser)
        return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
      if (authenticatedUser.userId !== inviteToken.userId)
        return NextResponse.json({ message: "Unauthorized" }, { status: 403 });
    }

    // Keep these changes together. If any step throws an error, undo them all.
    await prisma.$transaction(async (tx) => {
      if (passwordHash !== null) {
        // Another invite may have set the password while we waited. Never replace it.
        const userUpdateResult = await tx.user.updateMany({
          where: { id: user.id, passwordHash: null },
          data: { passwordHash },
        });

        if (userUpdateResult.count === 0)
          throw new Error("INVITATION_NO_LONGER_VALID");
      }

      // Only a pending invite can make someone active here.
      const userLocationUpdateResult = await tx.userLocation.updateMany({
        where: {
          userId: inviteToken.userId,
          locationId: inviteToken.lid,
          status: "pending",
        },
        data: { status: "active" },
      });

      if (userLocationUpdateResult.count === 0) {
        throw new Error("INVITATION_NO_LONGER_VALID");
      }

      // Check the link again before marking it used. It may have expired or changed.
      const tokenUpdateResult = await tx.inviteToken.updateMany({
        where: {
          id: inviteToken.id,
          token: inviteString,
          used: false,
          expiresAt: { gt: new Date() },
        },
        data: { used: true },
      });

      if (tokenUpdateResult.count === 0) {
        throw new Error("INVITATION_NO_LONGER_VALID");
      }
    });

    return NextResponse.json(
      { message: "Account succesffully finalized" },
      { status: 200 },
    );
  } catch (e) {
    console.error("Failed to accept invitation:", e);
    // Tell the caller when the invite can no longer be accepted.
    if (e instanceof Error && e.message === "INVITATION_NO_LONGER_VALID") {
      return NextResponse.json(
        {
          message: "This invitation is no longer valid.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
};
