import 'dotenv/config'; 
import {readFileSync, readdirSync} from 'fs'; 
import path, { join, parse } from 'path'; 
import getExecStuff from '../utils/execStuff';
import { WalrusFile } from '@mysten/walrus';


function getContentType(extension: string): string {
    const mimeTypes: Record<string, string> = {
      '.html': 'text/html',
      '.css': 'text/css',
      '.js': 'application/javascript',
      '.ts': 'application/typescript',
      '.tsx': 'application/typescript',
      '.json': 'application/json',
      '.png': 'image/png',
      '.jpg': 'image/jpg',
      '.jpeg': 'image/jpeg',
      '.webp': 'image/webp',
      '.svg': 'image/svg+xml',
      '.ico': 'image/x-icon',
      '.txt': 'text/plain',
      '.md': 'text/markdown',
      '.scss': 'text/x-scss',
      '.ttf': 'font/ttf',
      '.woff': 'font/woff',
      '.woff2': 'font/woff2',
      '.gif': 'image/gif',
      '.mp4': 'video/mp4',
      '.mp3': 'audio/mpeg',
      '.wav': 'audio/wav',
      '.ogg': 'audio/ogg',
      '.webm': 'video/webm',
      '.mov': 'video/quicktime',
      '.pdf': 'application/pdf',
      '.zip': 'application/zip',
      '.7z': 'application/x-7z-compressed',
      '.rar': 'application/x-rar-compressed',
      '.tar': 'application/x-tar',
      '.gz': 'application/gzip',
      '.bz2': 'application/x-bzip2',
    };
    return mimeTypes[extension.toLowerCase()] ?? 'application/octet-stream';
}

function fileToBlob(filePath: string): Blob {
    try {
      const buffer = readFileSync(filePath);
      const ext = path.extname(filePath).toLowerCase();
      const mimeType = getContentType(ext);
      
      return new Blob([buffer], { type: mimeType });
    } catch (error) {
      console.error(`Error reading file ${filePath}:`, error);
      throw error;
    }
  }

async function main() {
    const { keypair, client } = getExecStuff();
    const dir = process.argv[2];
    const epochs = Number(process.argv[3] ?? process.env.WALRUS_EPOCHS ?? 3);
    if (!dir) {
        console.error('Usage: ts-node src/upload.ts <directory> [epochs]');
        process.exit(1);
    }

    const entries = readdirSync(dir, { withFileTypes: true }).filter((e) => e.isFile() && e.name !== '.DS_Store');
	if (entries.length === 0) {
		console.error('No files found in directory');
		process.exit(1);
	}

	const files = entries.map((ent) => {
        console.log(ent);
		const p = join(dir, ent.name);
        //console.log({name:ent.name, path:p});   
        const ext = parse(ent.name).ext;
        const contentType = getContentType(ext);
        console.log('name:', ent.name);
        console.log('contentType:', contentType);
        console.log('ext:', ext);
		const contents = readFileSync(p);
		return WalrusFile.from({
			contents: new Uint8Array(contents),
			identifier: ent.name,
            // tags: {
            //     'content-type' : contentType,
            // }
		});
	});
    console.log('Registering, uploading and certifying files...');

    
    const maxRetries = 3;
    let attempt = 0;
    let results;
    
    while (attempt <= maxRetries) {
        try {
            if (attempt > 0) {
                console.log(`Retry attempt ${attempt}/${maxRetries}...`);
                // Wait exponentially longer between retries
                await new Promise(resolve => setTimeout(resolve, 2000 * Math.pow(2, attempt - 1)));
            }
            
            results = await client.walrus.writeFiles({
                files,
                epochs,
                deletable: true,
                signer: keypair,
            });

            console.log('results:', results);
            
            // If we get here, the upload succeeded
            break;
        } catch (err) {
            console.error(`Upload attempt ${attempt + 1} failed:`, (err as any).message);
            if (attempt === maxRetries) {
                throw err; // Re-throw if we've exhausted retries
            }
            attempt++;
        }
    }
    for (const r of results as any) {
		console.log(`Uploaded ${r.id} -> blobId=${r.blobId} object=${r.blobObject.id.id}`);
	}
}

main().catch((e) => {
	console.error(e);
	process.exit(1);
});