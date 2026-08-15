import { runDailyPriceRefresh } from "../src/lib/price-refresh";
import { prisma } from "../src/lib/db";

runDailyPriceRefresh()
  .then(async (summary) => {
    console.log(summary.message);
    await prisma.$disconnect();
  })
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
