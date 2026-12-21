import { prisma } from "../prisma";
import type { RestaurantAccess } from "./types";

export const getRestaurantAccess = async (
  userId: string,
  restaurantId: string,
): Promise<RestaurantAccess | null> => {
  // Start with the restaurant so we can find an owner who has no staff record.
  const location = await prisma.location.findUnique({
    where: { id: restaurantId },
    select: {
      ownerId: true,
      users: {
        where: { userId },
        select: { role: true, status: true },
      },
    },
  });

  // A null result means the restaurant does not exist.
  if (!location) return null;

  const isOwner = location.ownerId === userId;

  // Each person can have at most one staff record per restaurant.
  const membership = location.users[0];

  const role = membership?.role;

  // Older records may say "owner". Only manager and employee count as staff.
  const isStaff = role === "manager" || role === "employee";

  const staffRole = isStaff ? role : null;

  const staffStatus = isStaff ? membership?.status : null;

  return { isOwner, staffRole, staffStatus };
};
