/** The signed-in user lacks the permission an action needs. Map to a 403 / a polite message, never a stack. */
export class ForbiddenError extends Error {
  constructor(message = "You do not have permission to do that.") {
    super(message);
    this.name = "ForbiddenError";
  }
}
