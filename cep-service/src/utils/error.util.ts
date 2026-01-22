import { NextFunction, Request, Response } from 'express';

export const errorHandler = (err: any, req: Request, res: Response, next: NextFunction) => {
  const status = err.status || 400

  // jwt middleware error handling
  if (err.name === 'UnauthorizedError' && err.code === 'credentials_required') {
    res.status(401).json({ statusCode: 401, message: 'Unauthorized' })
    return
  }

  // zod error handling
  if (err?.name && err.name === 'ZodError') {
    if (err?.issues && Array.isArray(err.issues)) {
      const zodMessage: string[] = []
      err.issues.map((item: any) => {
        zodMessage.push(item.message)
      })
      console.error(zodMessage.join(', '))
      res.status(400).json({ statusCode: status, message: zodMessage.join(', ') })
      return
    }
  }

  console.error(err)
  res.status(status).json({ statusCode: status, ...err })
  return
}
