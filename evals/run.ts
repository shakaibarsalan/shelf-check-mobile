import { shippedFiles } from "../tests/sqlite";
import { report } from "./score";

shippedFiles()
  .then(({ notices }) => report(notices))
  .then((lines) => console.log(lines.join("\n")));
