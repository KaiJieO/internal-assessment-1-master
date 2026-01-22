export interface UserRoleInfo {
  id: string;
  role: string;
  exp?: number;
  iat?: number;
}

declare global {
  namespace Express {
    interface Request {
      id: string;
    }
    interface User extends UserRoleInfo {}
  }
}