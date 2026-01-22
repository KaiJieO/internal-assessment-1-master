import { NextFunction, Request, Response } from 'express'

export const blockIPMiddleware = (req: Request, res: Response, next: NextFunction) => {
  const clientIP = req.ip || req.connection.remoteAddress

  if (clientIP && process.env.blockedIPs && process.env.blockedIPs.includes(clientIP)) {
    // Respond with a forbidden status if the IP is blocked
    return res.status(403).json({
      message: 'Forbidden - Your IP is blocked.',
    })
  }

  // Continue to the next middleware or route
  next()
}
