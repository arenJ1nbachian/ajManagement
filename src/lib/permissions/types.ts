// An owner can also work here as a manager or employee.
export type StaffRole = "manager" | "employee";

// These details apply to one person at one restaurant.
export type RestaurantAccess = {
  isOwner: boolean;
  // Both staff fields are null when the person has no staff role here.
  staffRole: StaffRole | null;
  staffStatus: "active" | "inactive" | "pending" | null;
};
