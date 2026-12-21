import { prisma } from "@/lib/prisma";
import { NextRequest, NextResponse } from "next/server";
import { fromDateString } from "@/lib/dateUtils";
import { getTokenUser } from "@/lib/tokens";
import { getRestaurantAccess } from "@/lib/permissions/access";
import {
  canManageShifts,
  canReceiveShifts,
  canViewDraftShifts,
} from "@/lib/permissions/policies";
import { isNonEmptyString } from "@/lib/validation";

// Treat shifts as drafts until we can tell which schedules have been published.
export async function GET(request: NextRequest) {
  try {
    const user = getTokenUser(request);

    if (!user)
      return NextResponse.json({ message: "Not signed in" }, { status: 401 });

    const { searchParams } = new URL(request.url);
    const locationId = searchParams.get("locationId");

    const stringStartDate: string | null = searchParams.get("startDate");

    const stringEndDate: string | null = searchParams.get("endDate");

    if (!locationId || !stringStartDate || !stringEndDate)
      return NextResponse.json(
        { message: "Missing required parameters" },
        { status: 400 },
      );

    const access = await getRestaurantAccess(user.userId, locationId);

    if (access === null || !canViewDraftShifts(access))
      return NextResponse.json(
        {
          message:
            "You don't have permission to view draft schedules at this restaurant.",
        },
        { status: 403 },
      );

    const startDate = fromDateString(stringStartDate);
    const endDate = fromDateString(stringEndDate);

    // Include both dates. A person may also have shifts at another restaurant,
    // so check the restaurant on each shift through its position.
    const schedules = await prisma.userLocation.findMany({
      where: { locationId },
      select: {
        user: {
          select: {
            id: true,
            firstname: true,
            lastname: true,
            shiftAssignments: {
              select: {
                id: true,
                start: true,
                end: true,
                date: true,
                position: {
                  select: {
                    name: true,
                    id: true,
                  },
                },
              },
              where: {
                date: {
                  gte: startDate,
                  lte: endDate,
                },
                position: {
                  locationId,
                },
              },
            },
          },
        },
      },
    });

    // Send just the date so the calendar gets a value like 2026-12-01.
    const result = schedules.map((s) => ({
      user: {
        ...s.user,
        shiftAssignments: s.user.shiftAssignments.map((a) => ({
          ...a,
          date: a.date.toISOString().split("T")[0],
        })),
      },
    }));

    return NextResponse.json(result, { status: 200 });
  } catch (e) {
    console.error("Failed to fetch shifts:", e);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
}

// The user ID in the form belongs to the person getting the shift.
export async function POST(request: NextRequest) {
  const user = getTokenUser(request);

  if (!user)
    return NextResponse.json({ message: "Not signed in" }, { status: 401 });

  try {
    const body = await request.json();
    const {
      userId: employeeId,
      date,
      start,
      end,
      positionId,
      locationId,
    } = body;

    const requiredFields = [
      employeeId,
      date,
      start,
      end,
      positionId,
      locationId,
    ];

    if (!requiredFields.every(isNonEmptyString)) {
      return NextResponse.json(
        { message: "Missing or invalid parameters" },
        { status: 400 },
      );
    }

    const access = await getRestaurantAccess(user.userId, locationId);

    if (access === null || !canManageShifts(access))
      return NextResponse.json(
        {
          message:
            "You don't have permission to manage shifts at this restaurant.",
        },
        { status: 403 },
      );

    // Make sure this position belongs to the restaurant being scheduled.
    const position = await prisma.position.findUnique({
      where: { id: positionId, locationId },
      select: { id: true },
    });

    if (!position) {
      return NextResponse.json(
        { message: "Position not found at this restaurant." },
        { status: 404 },
      );
    }

    // Check that the person getting the shift is active staff here.
    const employeeAccess = await getRestaurantAccess(employeeId, locationId);

    if (employeeAccess === null || !canReceiveShifts(employeeAccess))
      return NextResponse.json(
        {
          message:
            "The selected employee is not eligible to receive shifts at this restaurant.",
        },
        { status: 422 },
      );

    // A staff member can only work shifts for positions assigned to them.
    const employeePosition = await prisma.userPosition.findUnique({
      where: {
        userId_positionId: { userId: employeeId, positionId },
      },
      select: {
        positionId: true,
      },
    });

    if (!employeePosition) {
      return NextResponse.json(
        {
          message:
            "The selected employee is not assigned to the specified position.",
        },
        { status: 422 },
      );
    }

    const dateObj = fromDateString(date);

    // This saves one shift per person per day here. Saving again edits that shift.
    const existing = await prisma.shiftAssignment.findFirst({
      where: {
        userId: employeeId,
        date: dateObj,
        position: { locationId },
      },
    });

    let newShift = null;

    if (existing) {
      newShift = await prisma.shiftAssignment.update({
        where: { id: existing.id },
        data: { start, end, positionId },
      });
    } else {
      newShift = await prisma.shiftAssignment.create({
        data: { userId: employeeId, date: dateObj, start, end, positionId },
      });
    }

    return NextResponse.json(newShift, { status: 200 });
  } catch (e) {
    console.error("Failed to create or update shift:", e);
    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
}

export async function DELETE(request: NextRequest) {
  const user = getTokenUser(request);

  if (!user)
    return NextResponse.json({ message: "Not signed in" }, { status: 401 });

  try {
    const body = await request.json();

    const { sid } = body;

    if (!isNonEmptyString(sid))
      return NextResponse.json(
        { message: "Missing or invalid parameters" },
        { status: 400 },
      );

    // Use the saved shift to find which restaurant controls who can delete it.
    const shift = await prisma.shiftAssignment.findUnique({
      where: {
        id: sid,
      },
      select: {
        position: {
          select: { locationId: true },
        },
      },
    });

    if (!shift)
      return NextResponse.json({ message: "Shift not found" }, { status: 404 });

    const access = await getRestaurantAccess(
      user.userId,
      shift.position.locationId,
    );

    if (access === null || !canManageShifts(access))
      return NextResponse.json(
        { message: "Not authorized to manage this shift" },
        { status: 403 },
      );

    await prisma.shiftAssignment.delete({ where: { id: sid } });

    return NextResponse.json({ message: "Shift deleted" }, { status: 200 });
  } catch (e) {
    console.error("Failed to delete shift:", e);

    return NextResponse.json(
      { message: "Internal server error" },
      { status: 500 },
    );
  }
}
