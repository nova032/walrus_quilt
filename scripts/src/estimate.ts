import 'dotenv/config';
import { statSync, readdirSync, readFileSync } from 'fs';
import { join } from 'path';
import getExecStuff from '../utils/execStuff';
import { WalrusFile } from '@mysten/walrus';

function formatWal(amount: bigint): string {
	// 1 WAL = 1e9 FROST
	const whole = amount / 1_000_000_000n;
	const frac = amount % 1_000_000_000n;
	const fracStr = frac.toString().padStart(9, '0').replace(/0+$/, '');
	return fracStr ? `${whole}.${fracStr} WAL` : `${whole} WAL`;
}

async function main() {
    const { walrusClient } = getExecStuff();
	const dir = process.argv[2];
	const epochs = Number(process.argv[3] ?? process.env.WALRUS_EPOCHS ?? 3);
	if (!dir) {
		console.error('Usage: ts-node src/estimate.ts <directory> [epochs]');
		process.exit(1);
	}

	const entries = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && e.name !== '.DS_Store');
	if (entries.length === 0) {
		console.error('No files found in directory');
		process.exit(1);
	}

	// Collect per-file sizes
	const fileInfos = entries.map((ent) => {
		const p = join(dir, ent.name);
		const { size } = statSync(p);
		return { name: ent.name, path: p, size };
	});

	const files = entries.map((ent) => {
		const p = join(dir, ent.name);
		const contents = readFileSync(p);
		return WalrusFile.from({
			contents: new Uint8Array(contents),
			identifier: ent.name,
		});
	});

	const totalRaw = fileInfos.reduce((acc, fi) => acc + fi.size, 0);

	const { quilt } = await walrusClient.encodeQuilt({
		blobs: await Promise.all(
			files.map(async (f) => ({
				contents: await f.bytes(),
				identifier: await f.getIdentifier() || 'file',
				// tags not required for estimate
			})),
		),
	});
	const encodedSize = quilt.length;

	const { storageCost, writeCost, totalCost } = await walrusClient.storageCost(encodedSize, epochs);

	console.log('Directory:', dir);
	console.log('Files:', entries.length);
	for (const fi of fileInfos) {
		const mb = (fi.size / (1024 * 1024)).toFixed(2);
		console.log(`  ${fi.name}: ${mb} MB`);
	}
	console.log('Total raw bytes:', totalRaw);
	console.log('Total raw MB:', (totalRaw / (1024 * 1024)).toFixed(2));
	console.log('Estimated encoded bytes (quilt):', encodedSize);
	console.log('Epochs:', epochs);
	console.log('Estimated WAL costs:');
	console.log('  Storage:', formatWal(storageCost));
	console.log('  Write   :', formatWal(writeCost));
	console.log('  Total   :', formatWal(totalCost));
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});

