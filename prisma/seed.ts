import { PrismaClient } from "@prisma/client";
import { seedDemo } from "../src/lib/demo-seed";

const db = new PrismaClient();

seedDemo(db)
  .then((r) => {
    console.log(
      `Seeded ${r.elections} elections, ${r.candidates} candidates, ${r.votes} chained votes, ${r.voters} voters.`,
    );
    console.log("Demo voters: demo-voter-01@verivote.demo … demo-voter-40@verivote.demo");
  })
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => db.$disconnect());
