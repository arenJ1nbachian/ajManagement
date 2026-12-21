import { getRestaurantAccess } from "@/lib/permissions/access";
import { canCompleteRestaurantSetup } from "@/lib/permissions/policies";
import { prisma } from "@/lib/prisma";
import { getTokenUser } from "@/lib/tokens";
import { NextRequest, NextResponse } from "next/server";

export const POST = async (request: NextRequest) => {
  const user = getTokenUser(request);

  if (!user)
    return NextResponse.json({ message: "Not signed in" }, { status: 401 });

  try {
    const body = await request.json();

    const { locationId } = body;

    if (typeof locationId !== "string")
      return NextResponse.json(
        { message: "No locationId provided" },
        { status: 400 },
      );

    // Only the owner of this restaurant can finish setup.
    const access = await getRestaurantAccess(user.userId, locationId);

    if (access === null || !canCompleteRestaurantSetup(access))
      return NextResponse.json(
        {
          message:
            "You don't have permission to complete the setup for this restaurant.",
        },
        { status: 403 },
      );

    // Save when the owner finished setup.
    const updatedLocation = await prisma.location.update({
      where: { id: locationId },
      data: { setupCompletedAt: new Date() },
    });

    return NextResponse.json(updatedLocation, { status: 200 });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
};
