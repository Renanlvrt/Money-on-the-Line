// Installs the git pre-commit hook that runs scripts/check-secrets.mjs.
import { writeFileSync } from "node:fs";
writeFileSync(".git/hooks/pre-commit", "#!/bin/sh\nnode scripts/check-secrets.mjs\n", { mode: 0o755 });
console.log("pre-commit hook installed");
