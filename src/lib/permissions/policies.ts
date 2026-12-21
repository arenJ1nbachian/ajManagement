import type { RestaurantAccess, StaffRole } from "./types";

// Check each action separately so its rules can change later.
export const canManageShifts = (access: RestaurantAccess): boolean => {
  return isOwnerOrActiveManager(access);
};

export const canViewDraftShifts = (access: RestaurantAccess): boolean => {
  return isOwnerOrActiveManager(access);
};

export const canManageInvitation = (
  access: RestaurantAccess,
  targetRole: StaffRole,
): boolean => {
  // Only the owner can invite a manager. Active managers can invite employees.
  if (targetRole === "manager") {
    return access.isOwner;
  } else if (targetRole === "employee") {
    return isOwnerOrActiveManager(access);
  }
  return false;
};

// Even the owner must be active staff to get a shift.
export const canReceiveShifts = (access: RestaurantAccess): boolean => {
  return isActiveStaff(access);
};

// The person making the request is "access". The person leaving the team is "target".
export const canDeactivateStaff = (
  access: RestaurantAccess,
  target: RestaurantAccess,
): boolean => {
  if (!isActiveStaff(target)) return false;
  // A manager cannot remove the owner from the team.
  if (target.isOwner && !access.isOwner) return false;
  // The owner can remove any active staff member, including themselves.
  if (access.isOwner) return true;

  return isOwnerOrActiveManager(access) && target.staffRole === "employee";
};

// Leaving the staff does not change who owns the restaurant.
export const canLeaveRestaurant = (access: RestaurantAccess): boolean => {
  return isActiveStaff(access);
};

export const canCompleteRestaurantSetup = (
  access: RestaurantAccess,
): boolean => {
  return access.isOwner;
};

export const canChangeStaffRole = (
  access: RestaurantAccess,
  target: RestaurantAccess,
): boolean => {
  return access.isOwner && isActiveStaff(target);
};

export const canViewStaffDirectory = (access: RestaurantAccess): boolean => {
  return isOwnerOrActiveManager(access);
};

export const canManagePositions = (access: RestaurantAccess): boolean => {
  return isOwnerOrActiveManager(access);
};

// Active employees can see positions even though they cannot change them.
export const canViewPositions = (access: RestaurantAccess): boolean => {
  return access.isOwner || isActiveStaff(access);
};

// Owners keep their access even if they stop working here.
const isOwnerOrActiveManager = (access: RestaurantAccess): boolean => {
  return (
    access.isOwner ||
    (access.staffRole === "manager" && access.staffStatus === "active")
  );
};

const isActiveStaff = (access: RestaurantAccess): boolean => {
  return (
    access.staffStatus === "active" &&
    (access.staffRole === "employee" || access.staffRole === "manager")
  );
};
