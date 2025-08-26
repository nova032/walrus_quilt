import 'dotenv/config';
import { writeFileSync } from 'fs';
import { resolve } from 'path';
import getExecStuff from '../utils/execStuff';

async function main() {
	const blobId = process.argv[2];
	const identifier = process.argv[3];
	const outPath = process.argv[4];
	if (!blobId || !identifier) {
		console.error('Usage: ts-node src/readOne.ts <blobId> <identifier> [outFile]');
		process.exit(1);
	}

	const { walrusClient } = getExecStuff();
   // const  files = await walrusClient.getFiles({ids: [blobId]});
	const blob = await walrusClient .getBlob({ blobId });
	const [file] = await blob.files({ identifiers: [identifier] });
	if (!file) {
		console.error('File not found in quilt');
		process.exit(1);
	}
	const bytes = await file.bytes();
	if (outPath) {
		const path = resolve(outPath);
		writeFileSync(path, Buffer.from(bytes));
		console.log('Wrote', path);
	} else {
		process.stdout.write(Buffer.from(bytes));
	}
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});
