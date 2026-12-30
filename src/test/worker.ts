// The Worker the tests run in: the shop's Durable Objects and its Cron and Queue handlers,
// without TanStack Start's server entry (`src/server.ts`), which only builds inside the app's
// Vite config.
import { workerHandlers } from "@/worker";
import type { WorkerHandler } from "@/worker";

export {
  AssistantBudget,
  CheckoutRelease,
  Conversation,
  CustomerCheckouts,
  Inbox,
  PaymentSettlement,
  PieceHold,
} from "@/worker/dos";

export default workerHandlers satisfies WorkerHandler;
