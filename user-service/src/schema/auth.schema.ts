import {z} from "zod";

export interface UserRoleInfo {
  id: string;
  username: string | null;
  roles: string[];
  role:{
    name: string;
    id:string;
  }[]
}

export const loginSchema = z.object({
  email: z.string({
    required_error: "email is required",
  }),
  password: z.string({
    required_error: "password is required",
  }),
});

export type LoginType = z.infer<typeof loginSchema>;

export const refreshTokenSchema = z.object({
  refreshToken: z.string({
    required_error: "refreshToken is required",
  }),
});

export type RefreshTokenSchema = z.infer<typeof refreshTokenSchema>;