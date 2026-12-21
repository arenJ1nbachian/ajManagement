// Treat a string made up of spaces as empty.
export const isNonEmptyString = (value: unknown): value is string => {
  return typeof value === "string" && value.trim().length > 0;
};

// Return null if we cannot read the body as a JSON object.
export const parseJsonBody = async (
  request: Request,
): Promise<Record<string, unknown> | null> => {
  try {
    const body = await request.json();

    if (typeof body !== "object" || body === null || Array.isArray(body)) {
      return null;
    }

    // Each route still needs to check the fields it uses.
    return body;
  } catch (e) {
    console.error("Failed to parse JSON body:", e);
    return null;
  }
};
