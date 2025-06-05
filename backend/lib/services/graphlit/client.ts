import { Graphlit } from "graphlit-client";

export const graphlit = new Graphlit(
  process.env.GRAPHLIT_ORGANIZATION_ID!,
  process.env.GRAPHLIT_ENVIRONMENT_ID!,
  process.env.GRAPHLIT_JWT_SECRET!,
  undefined, // ownerId
  undefined, // userId
  process.env.GRAPHLIT_API_URI!
); 