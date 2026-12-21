import { getRestaurantAccess } from "@/lib/permissions/access";
import {
  canManagePositions,
  canViewPositions,
} from "@/lib/permissions/policies";
import { prisma } from "@/lib/prisma";
import { PALETTE } from "@/lib/roleColorPalette";
import { getTokenUser } from "@/lib/tokens";
import { NextRequest, NextResponse } from "next/server";

// Owners and active managers can add positions like Server or Cook.
export async function POST(request: NextRequest) {
  const user = getTokenUser(request);

  if (!user)
    return NextResponse.json({ message: "Not signed in" }, { status: 401 });

  try {
    const body = await request.json();
    const { locationId, names } = body;

    if (typeof locationId !== "string")
      return NextResponse.json(
        { message: "No locationId provided!" },
        { status: 400 },
      );

    const access = await getRestaurantAccess(user.userId, locationId);

    if (access === null || !canManagePositions(access))
      return NextResponse.json(
        {
          message:
            "You don't have permission to manage positions at this restaurant.",
        },
        { status: 403 },
      );

    if (!Array.isArray(names))
      return NextResponse.json(
        { message: "Add at least one role." },
        { status: 400 },
      );

    // Remove extra spaces and skip blank names.
    const newPositions = names.map((n) => n.trim()).filter((n) => n.length > 0);

    if (newPositions.length === 0)
      return NextResponse.json(
        { message: "Add at least one role." },
        { status: 400 },
      );

    const existingPositions = await prisma.position.findMany({
      where: { locationId },
      select: { name: true, color: true },
    });

    // Treat "Server" and "server" as the same position, even in the same request.
    const seen = new Set(existingPositions.map((p) => p.name.toLowerCase()));
    const namesToCreate: string[] = [];

    for (const newPosition of newPositions) {
      const key = newPosition.toLowerCase();
      if (seen.has(key)) continue;
      seen.add(key);
      namesToCreate.push(newPosition);
    }

    const seenColors = new Set(
      existingPositions.map((p) => p.color.toLowerCase()),
    );

    // Pick colors that are still free so positions are easier to tell apart.
    const freeColors = PALETTE.filter((color) => !seenColors.has(color));

    const positionsToCreate = namesToCreate.map((n, i) => ({
      name: n,
      color: freeColors[i] ?? PALETTE[i % PALETTE.length],
      locationId,
    }));

    const data = await prisma.position.createManyAndReturn({
      data: positionsToCreate,
    });

    return NextResponse.json(data, { status: 201 });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
}

// Active employees can also see the list of positions.
export async function GET(request: NextRequest) {
  const user = getTokenUser(request);

  if (!user)
    return NextResponse.json({ message: "Not signed in" }, { status: 401 });

  try {
    const { searchParams } = new URL(request.url);

    const locationId = searchParams.get("locationId");

    if (!locationId) {
      return NextResponse.json(
        { message: "Missing required parameters" },
        { status: 400 },
      );
    }

    const access = await getRestaurantAccess(user.userId, locationId);

    if (access === null || !canViewPositions(access))
      return NextResponse.json(
        {
          message:
            "You don't have permission to view positions at this restaurant.",
        },
        { status: 403 },
      );

    const positions = await prisma.position.findMany({
      where: { locationId },
      select: { id: true, name: true, color: true },
    });

    return NextResponse.json(positions, { status: 200 });
  } catch (e) {
    console.error(e);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
}
