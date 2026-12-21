import * as migration_20261220_205507_init from "./20261220_205507_init";
import * as migration_20261220_221723_drop_reminder_claim from "./20261220_221723_drop_reminder_claim";

export const migrations = [
  {
    up: migration_20261220_205507_init.up,
    down: migration_20261220_205507_init.down,
    name: "20261220_205507_init",
  },
  {
    up: migration_20261220_221723_drop_reminder_claim.up,
    down: migration_20261220_221723_drop_reminder_claim.down,
    name: "20261220_221723_drop_reminder_claim",
  },
];
