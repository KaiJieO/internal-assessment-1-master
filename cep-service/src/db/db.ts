import {Prisma, PrismaClient } from '@prisma/client'

// Create the Prisma client with middleware
const prisma = new PrismaClient({
  datasources: { db: { url: process.env.DATABASE_URL } },
  log: [
    { emit: 'event', level: 'query' },
    { emit: 'stdout', level: 'error' },
    { emit: 'stdout', level: 'info' },
    { emit: 'stdout', level: 'warn' },
  ],
})

export default prisma