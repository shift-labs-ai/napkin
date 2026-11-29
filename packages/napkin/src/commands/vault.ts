import { formatSize } from "../core/vault.js";
import { Napkin } from "../napkin.js";
import { bold, dim, type OutputOptions, output } from "../utils/output.js";
import { cliRoot } from "../utils/vault.js";

export async function vault(opts: OutputOptions & { vault?: string }) {
  const n = new Napkin(cliRoot(opts.vault));
  const meta = n.info();

  output(opts, {
    json: () => meta,
    human: () => {
      console.log(`${dim("name")}       ${bold(meta.name)}`);
      console.log(`${dim("path")}       ${meta.path}`);
      console.log(`${dim("files")}      ${meta.files}`);
      console.log(`${dim("folders")}    ${meta.folders}`);
      console.log(`${dim("size")}       ${formatSize(meta.size)}`);
    },
  });
}
