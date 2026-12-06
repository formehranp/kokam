import { auth } from "@/auth";
import {
  type AuthenticatedActor,
  AuthorizationError,
  hasPermission,
  type Permission,
} from "./policy";

export * from "./policy";

export async function getVerifiedActor(): Promise<AuthenticatedActor | null> {
  const session = await auth();
  if (!session?.user || session.user.isRevoked) {
    return null;
  }
  return {
    id: session.user.id,
    phone: session.user.phone,
    email: session.user.email,
    name: session.user.name,
    role: session.user.role,
    sessionVersion: session.user.sessionVersion,
  };
}

export async function requireAuthenticatedActor(): Promise<AuthenticatedActor> {
  const actor = await getVerifiedActor();
  if (!actor) {
    throw new AuthorizationError(401, "ابتدا وارد حساب کاربری خود شوید.");
  }
  return actor;
}

export async function requirePermission(
  permission: Permission,
): Promise<AuthenticatedActor> {
  const actor = await requireAuthenticatedActor();
  if (!hasPermission(actor.role, permission)) {
    throw new AuthorizationError(
      403,
      "شما مجوز لازم برای انجام این عملیات را ندارید.",
    );
  }
  return actor;
}
