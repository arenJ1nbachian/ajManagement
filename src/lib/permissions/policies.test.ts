import { describe, it, expect } from "vitest";
import {
  canManageShifts,
  canViewDraftShifts,
  canManagePositions,
  canViewStaffDirectory,
  canReceiveShifts,
  canLeaveRestaurant,
  canViewPositions,
  canChangeStaffRole,
  canCompleteRestaurantSetup,
  canDeactivateStaff,
  canManageInvitation,
} from "./policies";
import type { RestaurantAccess, StaffRole } from "./types";

type TestCase = {
  description: string;
  access: RestaurantAccess;
  expected: boolean;
};

type InvitationTestCase = TestCase & {
  targetRole: StaffRole;
};

type StaffActionTestCase = TestCase & {
  target: RestaurantAccess;
};

const ownerOrActiveManagerTestCases: TestCase[] = [
  {
    description: "allows an owner without employment",
    access: { isOwner: true, staffRole: null, staffStatus: null },
    expected: true,
  },
  {
    description: "allows an active manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    expected: true,
  },
  {
    description: "allows an owner with inactive employment",
    access: { isOwner: true, staffRole: "manager", staffStatus: "inactive" },
    expected: true,
  },
  {
    description: "denies an inactive manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "inactive" },
    expected: false,
  },
  {
    description: "denies a pending manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "pending" },
    expected: false,
  },
  {
    description: "denies an active employee",
    access: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    expected: false,
  },
  {
    description: "denies an inactive employee",
    access: {
      isOwner: false,
      staffRole: "employee",
      staffStatus: "inactive",
    },
    expected: false,
  },
  {
    description: "denies a pending employee",
    access: { isOwner: false, staffRole: "employee", staffStatus: "pending" },
    expected: false,
  },
  {
    description: "denies a non member",
    access: { isOwner: false, staffRole: null, staffStatus: null },
    expected: false,
  },
];

const activeStaffTestCases: TestCase[] = [
  {
    description: "denies an owner without employment",
    access: { isOwner: true, staffRole: null, staffStatus: null },
    expected: false,
  },
  {
    description: "allows an owner with active employment",
    access: { isOwner: true, staffRole: "manager", staffStatus: "active" },
    expected: true,
  },
  {
    description: "denies an owner with inactive employment",
    access: { isOwner: true, staffRole: "manager", staffStatus: "inactive" },
    expected: false,
  },
  {
    description: "allows an active manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    expected: true,
  },
  {
    description: "denies an inactive manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "inactive" },
    expected: false,
  },
  {
    description: "denies a pending manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "pending" },
    expected: false,
  },
  {
    description: "allows an active employee",
    access: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    expected: true,
  },
  {
    description: "denies an inactive employee",
    access: { isOwner: false, staffRole: "employee", staffStatus: "inactive" },
    expected: false,
  },
  {
    description: "denies a pending employee",
    access: { isOwner: false, staffRole: "employee", staffStatus: "pending" },
    expected: false,
  },
  {
    description: "denies a non member",
    access: { isOwner: false, staffRole: null, staffStatus: null },
    expected: false,
  },
];

const ownerOnlyTestCases: TestCase[] = [
  {
    description: "allows an owner without employment",
    access: { isOwner: true, staffRole: null, staffStatus: null },
    expected: true,
  },
  {
    description: "allows an owner with active employment",
    access: { isOwner: true, staffRole: "manager", staffStatus: "active" },
    expected: true,
  },
  {
    description: "allows an owner with inactive employment",
    access: { isOwner: true, staffRole: "manager", staffStatus: "inactive" },
    expected: true,
  },
  {
    description: "denies an active manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    expected: false,
  },
  {
    description: "denies an inactive manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "inactive" },
    expected: false,
  },
  {
    description: "denies a pending manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "pending" },
    expected: false,
  },
  {
    description: "denies an active employee",
    access: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    expected: false,
  },
  {
    description: "denies an inactive employee",
    access: { isOwner: false, staffRole: "employee", staffStatus: "inactive" },
    expected: false,
  },
  {
    description: "denies a pending employee",
    access: { isOwner: false, staffRole: "employee", staffStatus: "pending" },
    expected: false,
  },
  {
    description: "denies a non member",
    access: { isOwner: false, staffRole: null, staffStatus: null },
    expected: false,
  },
];

const invitationTestCases: InvitationTestCase[] = [
  {
    description: "allows an owner without employment to invite a manager",
    access: { isOwner: true, staffRole: null, staffStatus: null },
    expected: true,
    targetRole: "manager",
  },
  {
    description: "allows an owner without employment to invite an employee",
    access: { isOwner: true, staffRole: null, staffStatus: null },
    expected: true,
    targetRole: "employee",
  },
  {
    description: "allows an owner with inactive employment to invite a manager",
    access: { isOwner: true, staffRole: "manager", staffStatus: "inactive" },
    expected: true,
    targetRole: "manager",
  },
  {
    description:
      "allows an owner with inactive employment to invite an employee",
    access: { isOwner: true, staffRole: "manager", staffStatus: "inactive" },
    expected: true,
    targetRole: "employee",
  },
  {
    description: "denies an active manager to invite a manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    expected: false,
    targetRole: "manager",
  },
  {
    description: "allows an active manager to invite an employee",
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    expected: true,
    targetRole: "employee",
  },
  {
    description: "denies an inactive manager to invite a manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "inactive" },
    expected: false,
    targetRole: "manager",
  },
  {
    description: "denies an inactive manager to invite an employee",
    access: { isOwner: false, staffRole: "manager", staffStatus: "inactive" },
    expected: false,
    targetRole: "employee",
  },
  {
    description: "denies a pending manager to invite a manager",
    access: { isOwner: false, staffRole: "manager", staffStatus: "pending" },
    expected: false,
    targetRole: "manager",
  },
  {
    description: "denies a pending manager to invite an employee",
    access: { isOwner: false, staffRole: "manager", staffStatus: "pending" },
    expected: false,
    targetRole: "employee",
  },
  {
    description: "denies an active employee to invite a manager",
    access: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    expected: false,
    targetRole: "manager",
  },
  {
    description: "denies an active employee to invite an employee",
    access: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    expected: false,
    targetRole: "employee",
  },
  {
    description: "denies a non member to invite a manager",
    access: { isOwner: false, staffRole: null, staffStatus: null },
    expected: false,
    targetRole: "manager",
  },
  {
    description: "denies a non member to invite an employee",
    access: { isOwner: false, staffRole: null, staffStatus: null },
    expected: false,
    targetRole: "employee",
  },
];

const changeStaffRoleTestCases: StaffActionTestCase[] = [
  {
    access: { isOwner: true, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    description: "allows an owner to change staff roles of an active employee",
    expected: true,
  },
  {
    access: { isOwner: true, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    description: "allows an owner to change staff roles of an active manager",
    expected: true,
  },
  {
    access: { isOwner: true, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: "employee", staffStatus: "inactive" },
    description:
      "denies an owner to change staff roles of an inactive employee",
    expected: false,
  },
  {
    access: { isOwner: true, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: "employee", staffStatus: "pending" },
    description: "denies an owner to change staff roles of a pending employee",
    expected: false,
  },
  {
    access: { isOwner: true, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: null, staffStatus: null },
    description: "denies an owner to change staff roles of a non member",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    target: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    description:
      "denies an active manager to change staff roles of an active employee",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    target: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    description:
      "denies an active manager to change staff roles of an active manager",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    target: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    description:
      "denies an active employee to change staff roles of an active employee",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    description:
      "denies a non member to change staff roles of an active employee",
    expected: false,
  },
];

const deactivateStaffTestCases: StaffActionTestCase[] = [
  {
    access: { isOwner: true, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    description: "allows the owner to deactivate an active employee",
    expected: true,
  },
  {
    access: { isOwner: true, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    description: "allows the owner to deactivate an active manager",
    expected: true,
  },
  {
    access: { isOwner: true, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: "employee", staffStatus: "inactive" },
    description: "prevents the owner from deactivating an inactive employee",
    expected: false,
  },
  {
    access: { isOwner: true, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: "employee", staffStatus: "pending" },
    description: "prevents the owner from deactivating a pending employee",
    expected: false,
  },
  {
    access: { isOwner: true, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: null, staffStatus: null },
    description: "prevents the owner from deactivating a non-member",
    expected: false,
  },
  {
    access: { isOwner: true, staffRole: "employee", staffStatus: "active" },
    target: { isOwner: true, staffRole: "employee", staffStatus: "active" },
    description: "allows the owner to deactivate their own active employment",
    expected: true,
  },
  {
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    target: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    description: "allows an active manager to deactivate an active employee",
    expected: true,
  },
  {
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    target: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    description:
      "prevents an active manager from deactivating another active manager",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    target: { isOwner: false, staffRole: "employee", staffStatus: "inactive" },
    description:
      "prevents an active manager from deactivating an inactive employee",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    target: { isOwner: false, staffRole: "employee", staffStatus: "pending" },
    description:
      "prevents an active manager from deactivating a pending employee",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: "manager", staffStatus: "active" },
    target: { isOwner: true, staffRole: "employee", staffStatus: "active" },
    description:
      "prevents an active manager from deactivating the owner working as an employee",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: "manager", staffStatus: "inactive" },
    target: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    description:
      "prevents an inactive manager from deactivating an active employee",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: "manager", staffStatus: "pending" },
    target: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    description:
      "prevents a pending manager from deactivating an active employee",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    target: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    description:
      "prevents an active employee from deactivating another active employee",
    expected: false,
  },
  {
    access: { isOwner: false, staffRole: null, staffStatus: null },
    target: { isOwner: false, staffRole: "employee", staffStatus: "active" },
    description: "prevents a non-member from deactivating an active employee",
    expected: false,
  },
];

const ownerOrActiveStaffTestCases: TestCase[] = activeStaffTestCases.map(
  (testCase) => {
    if (testCase.access.isOwner) {
      return {
        ...testCase,
        expected: true,
        description: testCase.description.replace("denies", "allows"),
      };
    }
    return testCase;
  },
);

describe("canManageShifts", () => {
  it.each(ownerOrActiveManagerTestCases)(
    "$description",
    ({ access, expected }) => {
      // Act
      const result = canManageShifts(access);
      // Assert
      expect(result).toBe(expected);
    },
  );
});

describe("canViewDraftShifts", () => {
  it.each(ownerOrActiveManagerTestCases)(
    "$description",
    ({ access, expected }) => {
      // Act
      const result = canViewDraftShifts(access);
      // Assert
      expect(result).toBe(expected);
    },
  );
});

describe("canViewStaffDirectory", () => {
  it.each(ownerOrActiveManagerTestCases)(
    "$description",
    ({ access, expected }) => {
      // Act
      const result = canViewStaffDirectory(access);
      // Assert
      expect(result).toBe(expected);
    },
  );
});

describe("canManagePositions", () => {
  it.each(ownerOrActiveManagerTestCases)(
    "$description",
    ({ access, expected }) => {
      // Act
      const result = canManagePositions(access);
      // Assert
      expect(result).toBe(expected);
    },
  );
});

describe("canReceiveShifts", () => {
  it.each(activeStaffTestCases)("$description", ({ access, expected }) => {
    // Act
    const result = canReceiveShifts(access);
    // Assert
    expect(result).toBe(expected);
  });
});

describe("canLeaveRestaurant", () => {
  it.each(activeStaffTestCases)("$description", ({ access, expected }) => {
    // Act
    const result = canLeaveRestaurant(access);
    // Assert
    expect(result).toBe(expected);
  });
});

describe("canViewPositions", () => {
  it.each(ownerOrActiveStaffTestCases)(
    "$description",
    ({ access, expected }) => {
      // Act
      const result = canViewPositions(access);
      // Assert
      expect(result).toBe(expected);
    },
  );
});

describe("canCompleteRestaurantSetup", () => {
  it.each(ownerOnlyTestCases)("$description", ({ access, expected }) => {
    // Act
    const result = canCompleteRestaurantSetup(access);
    // Assert
    expect(result).toBe(expected);
  });
});

describe("canManageInvitation", () => {
  it.each(invitationTestCases)(
    "$description",
    ({ access, targetRole, expected }) => {
      // Act
      const result = canManageInvitation(access, targetRole);
      // Assert
      expect(result).toBe(expected);
    },
  );
});

describe("canDeactivateStaff", () => {
  it.each(deactivateStaffTestCases)(
    "$description",
    ({ access, target, expected }) => {
      // Act
      const result = canDeactivateStaff(access, target);
      // Assert
      expect(result).toBe(expected);
    },
  );
});

describe("canChangeStaffRole", () => {
  it.each(changeStaffRoleTestCases)(
    "$description",
    ({ access, target, expected }) => {
      // Act
      const result = canChangeStaffRole(access, target);
      // Assert
      expect(result).toBe(expected);
    },
  );
});
