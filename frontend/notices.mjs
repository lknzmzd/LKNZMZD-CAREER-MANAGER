import { readFileSync, writeFileSync } from "node:fs";

const packages = ["@fontsource-variable/inter", "lucide-react", "react", "react-dom", "scheduler", "zod"];
const notices = packages.map(name => name + "\n\n" + readFileSync("node_modules/" + name + "/LICENSE", "utf8"));
writeFileSync(process.argv[2] + "/assets/third-party.txt", notices.join("\n\n"));
