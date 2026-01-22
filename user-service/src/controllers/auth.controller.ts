import { Request, Response, NextFunction } from 'express';
import {login} from "../services/auth.service";

export const loginController = async (
  req: Request,
  res: Response,
  next: NextFunction
) => {
  try {
    const result = await login();
    res.status(200).json(result);
  } catch (err) {
    next(err);
  }
}