import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { $Enums, Role } from "@generated/prisma";
import crypto from "crypto";
import { Resend } from "resend";
import { getTokenUser } from "@/lib/tokens";
import { isNonEmptyString } from "@/lib/validation";
import { getRestaurantAccess } from "@/lib/permissions/access";
import {
  canDeactivateStaff,
  canManageInvitation,
  canViewStaffDirectory,
} from "@/lib/permissions/policies";

interface InitialInformation {
  firstname: string;
  lastname: string;
  email: string;
  phone?: string;
  role: Role;
  lid: string;
  positionIds?: string[];
}

// Invite someone to join this restaurant as an employee or manager.
export const POST = async (request: NextRequest) => {
  const user = getTokenUser(request);

  if (!user)
    return NextResponse.json({ message: "Not signed in" }, { status: 401 });

  try {
    const body: InitialInformation = await request.json();

    const {
      firstname,
      lastname,
      email,
      phone,
      role,
      lid,
      positionIds = [],
    } = body;

    if (
      !Array.isArray(positionIds) ||
      !positionIds.every((pid) => typeof pid === "string")
    )
      return NextResponse.json(
        { message: "Invalid position ids" },
        { status: 400 },
      );

    if (typeof lid !== "string")
      return NextResponse.json(
        { message: "Please provide a location!" },
        { status: 400 },
      );

    // An invitation cannot make someone an owner.
    if (role !== $Enums.Role.employee && role !== $Enums.Role.manager)
      return NextResponse.json(
        { message: "Role must be employee or manager" },
        { status: 400 },
      );

    if (!firstname || !lastname || !email)
      return NextResponse.json(
        { message: "Please fill out all information" },
        { status: 400 },
      );

    const access = await getRestaurantAccess(user.userId, lid);

    // Check who can send an invite for the chosen role.
    if (!access || !canManageInvitation(access, role))
      return NextResponse.json(
        {
          message: "You don't have permission to invite this person.",
        },
        { status: 403 },
      );

    const restaurant = await prisma.location.findUnique({
      where: { id: lid },
      select: { name: true },
    });

    if (!restaurant)
      return NextResponse.json(
        { message: "Restaurant not found" },
        { status: 404 },
      );

    // Every position must belong to this restaurant.
    const validPositionCount = await prisma.position.count({
      where: { id: { in: positionIds }, locationId: lid },
    });

    if (validPositionCount !== positionIds.length)
      return NextResponse.json(
        {
          message: "Some roles don't belong to this restaurant",
        },
        { status: 400 },
      );

    let isNewUser = false;
    // Reuse the same account when someone works at several restaurants.
    let invitedUser = await prisma.user.findUnique({ where: { email } });

    if (invitedUser) {
      const location = await prisma.userLocation.findUnique({
        where: {
          userId_locationId: { locationId: lid, userId: invitedUser.id },
        },
      });

      if (location)
        return NextResponse.json(
          {
            message: "This person is already on your team",
          },
          { status: 409 },
        );
    } else {
      isNewUser = true;
      invitedUser = await prisma.user.create({
        data: { firstname, lastname, email, phone },
      });
    }

    // People who already have a password can sign in with it.
    const hasAccount = !!invitedUser.passwordHash;

    const subject = hasAccount
      ? `Join ${restaurant.name} on ajManagement`
      : `You've been invited to ${restaurant.name}`;

    const heading = hasAccount
      ? `${invitedUser.firstname}, you've been added to a new team.`
      : `You've been invited, ${invitedUser.firstname}.`;

    const bodyText = hasAccount
      ? `${restaurant.name} added you to their team. Sign in with your existing account to join.`
      : `${restaurant.name} added you to their team on ajManagement. Set up your account to see your shifts.`;

    const buttonText = hasAccount
      ? `Join ${restaurant.name}`
      : "Set up your account";

    // Staff access starts when the person accepts the invitation.
    await prisma.userLocation.create({
      data: {
        userId: invitedUser.id,
        locationId: lid,
        status: "pending",
        role: role,
      },
    });

    await prisma.userPosition.createMany({
      data: positionIds.map((pid) => ({
        userId: invitedUser.id,
        positionId: pid,
      })),
      skipDuplicates: true,
    });

    // Give each invitation its own link that expires in 48 hours.
    const token = crypto.randomBytes(32).toString("hex");

    const inviteToken = await prisma.inviteToken.create({
      data: {
        token,
        userId: invitedUser.id,
        expiresAt: new Date(Date.now() + 48 * 60 * 60 * 1000),
        lid,
      },
    });

    const inviteLink = `${process.env.NEXT_PUBLIC_APP_URL}/invite?token=${token}`;

    const resend = new Resend(process.env.RESEND_API_KEY);

    const { error } = await resend.emails.send({
      from: "noreply@ajmanagement.ca",
      to: email,
      subject: `${subject}`,
      html: `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="color-scheme" content="light only">
  <title>${subject}</title>
</head>
<body style="margin:0;padding:0;background:#fafaf9;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#fafaf9;">
    <tr>
      <td align="center" style="padding:40px 16px;">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:520px;">

          <!-- Logo row -->
          <tr>
            <td style="padding:0 4px 20px;">
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td width="40" height="40" align="center" valign="middle" style="width:40px;height:40px;background:#ffeed6;border-radius:8px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:15px;font-weight:700;color:#be4308;">aj</td>
                  <td style="padding-left:12px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:16px;font-weight:600;color:#1c1917;">ajManagement</td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Card -->
          <tr>
            <td style="background:#ffffff;border:1px solid #e7e5e4;border-radius:16px;padding:32px;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
              <h1 style="margin:0 0 12px;font-size:22px;line-height:1.3;font-weight:600;color:#1c1917;">${heading}</h1>
              <p style="margin:0 0 28px;font-size:15px;line-height:1.6;color:#78716c;">${bodyText}</p>

              <!-- Button -->
              <table role="presentation" cellpadding="0" cellspacing="0" border="0">
                <tr>
                  <td style="background:#0f766e;border-radius:10px;">
                    <a href="${inviteLink}" style="display:inline-block;padding:13px 24px;font-size:15px;font-weight:600;color:#ffffff;text-decoration:none;">${buttonText} &rarr;</a>
                  </td>
                </tr>
              </table>

              <p style="margin:24px 0 0;font-size:13px;line-height:1.6;color:#78716c;">This link expires in 48 hours.</p>
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:20px 4px 0;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;font-size:12px;line-height:1.6;color:#78716c;">
              If you weren't expecting this, you can safely ignore this email.<br>
              Button not working? Paste this into your browser:<br>
              <a href="${inviteLink}" style="color:#0f766e;word-break:break-all;">${inviteLink}</a>
            </td>
          </tr>

        </table>
      </td>
    </tr>
  </table>
</body>
</html>

`,
    });

    // If the email service reports a problem, try to undo the invite.
    if (error) {
      await prisma.inviteToken.delete({ where: { id: inviteToken.id } });
      await prisma.userLocation.delete({
        where: {
          userId_locationId: { locationId: lid, userId: invitedUser.id },
        },
      });
      await prisma.userPosition.deleteMany({
        where: { userId: invitedUser.id, positionId: { in: positionIds } },
      });
      if (isNewUser)
        await prisma.user.delete({ where: { id: invitedUser.id } });

      return NextResponse.json(
        {
          message: "Couldn't send the invite email. Try again",
        },
        { status: 502 },
      );
    }

    return NextResponse.json({ message: "Employee created" }, { status: 201 });
  } catch (e) {
    console.log(e);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
};

// Only owners and active managers can see staff contact details.
export const GET = async (request: NextRequest) => {
  const user = getTokenUser(request);

  if (!user)
    return NextResponse.json({ message: "Not signed in" }, { status: 401 });

  try {
    const searchParams = request.nextUrl.searchParams;

    const locationId = searchParams.get("locationId");

    if (!isNonEmptyString(locationId))
      return NextResponse.json(
        { message: "Missing required parameters" },
        { status: 400 },
      );

    const access = await getRestaurantAccess(user.userId, locationId);

    if (!access || !canViewStaffDirectory(access))
      return NextResponse.json(
        { message: "You don't have permission to view the staff directory." },
        { status: 403 },
      );

    const usersAtLocation = await prisma.userLocation.findMany({
      where: { locationId },
      select: {
        status: true,
        role: true,
        user: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            email: true,
            phone: true,
          },
        },
      },
    });

    return NextResponse.json(usersAtLocation, { status: 200 });
  } catch (e) {
    console.error("Failed to retrieve staff directory", e);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
};

// Mark the person inactive here. Keep their account and past shifts.
export const DELETE = async (request: NextRequest) => {
  const user = getTokenUser(request);

  if (!user)
    return NextResponse.json({ message: "Not signed in" }, { status: 401 });

  try {
    const body = await request.json();

    const { uid: employeeId, lid: locationId } = body;

    if (!isNonEmptyString(employeeId) || !isNonEmptyString(locationId))
      return NextResponse.json(
        { message: "Missing required parameters" },
        { status: 400 },
      );

    // Look up both people at the same restaurant. Either lookup can finish first.
    const [access, targetAccess] = await Promise.all([
      getRestaurantAccess(user.userId, locationId),
      getRestaurantAccess(employeeId, locationId),
    ]);

    if (
      !access ||
      !targetAccess ||
      !canDeactivateStaff(access, targetAccess) ||
      !targetAccess.staffRole
    )
      return NextResponse.json(
        { message: "You don't have permission to remove this employee." },
        { status: 403 },
      );

    // Only change an active record. Another request may have changed it already.
    const result = await prisma.userLocation.updateMany({
      where: {
        userId: employeeId,
        locationId,
        status: "active",
        role: targetAccess.staffRole,
      },
      data: { status: "inactive" },
    });

    if (result.count === 0) {
      return NextResponse.json(
        {
          message:
            "This employee's membership has changed. Please refresh and try again.",
        },
        { status: 409 },
      );
    }

    return NextResponse.json(
      { message: "Employee deactivated successfully" },
      { status: 200 },
    );
  } catch (e) {
    console.error("Failed to deactivate employee", e);
    return NextResponse.json(
      { message: "Internal Server Error" },
      { status: 500 },
    );
  }
};
