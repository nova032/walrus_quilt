import 'dotenv/config';
import { mkdirSync, writeFileSync } from 'fs';
import { resolve, join, parse } from 'path';
import getExecStuff from '../utils/execStuff';

const MIME_TO_EXT: Record<string, string> = {
    'image/jpeg': '.jpeg', 'image/jpg': '.jpg', 'image/png': '.png',
    'image/gif': '.gif', 'image/webp': '.webp', 'image/svg+xml': '.svg',
    'text/html': '.html', 'text/css': '.css', 'text/plain': '.txt',
    'text/markdown': '.md', 'application/javascript': '.js',
    'application/json': '.json', 'application/pdf': '.pdf',
    'application/zip': '.zip', 'application/octet-stream': '.bin'
};

const detectExtension = (bytes: Uint8Array): string => {
    if (bytes.length < 4) return '';
    const [b0, b1, b2, b3] = bytes;
    if (b0 === 0xFF && b1 === 0xD8) return '.jpg';
    if (b0 === 0x89 && b1 === 0x50 && b2 === 0x4E && b3 === 0x47) return '.png';
    if (b0 === 0x47 && b1 === 0x49 && b2 === 0x46) return '.gif';
    if (b0 === 0x25 && b1 === 0x50 && b2 === 0x44 && b3 === 0x46) return '.pdf';
    return '';
};

async function main() {
    const [,, blobId, outDirArg] = process.argv;
    
    if (!blobId) {
        console.error('Usage: ts-node src/readAll.ts <blobId> [outDir]');
        process.exit(1);
    }

    const outDir = resolve(outDirArg || process.cwd());
    mkdirSync(outDir, { recursive: true });

    const { walrusClient } = getExecStuff();
    console.log(`\nFetching blob: ${blobId}...`);

    try {
        // Try direct blob read first
        try {
            const blobData = await walrusClient.readBlob({ blobId });
            const filename = `blob_${blobId.substring(0, 8)}`;
            const dest = join(outDir, filename);
            writeFileSync(dest, Buffer.from(blobData));
            
            console.log(`\n✓ Downloaded blob (${blobData.length} bytes) -> ${dest}`);
            console.log('\nChecking for multiple files...');
        } catch (err: any) {
            if (err.message.includes('not certified')) {
                console.error('\nError: Blob is not certified yet');
                console.error('Wait 2-5 minutes after upload for certification.');
                return;
            }
        }

        // Try reading as quilt
        const blob = await walrusClient.getBlob({ blobId });
        const files = await blob.files().catch(() => []);

        if (!files.length) {
            console.log('No individual files found - blob downloaded as single file.');
            return;
        }

        console.log(`\n✓ Found ${files.length} file(s)\n${'='.repeat(50)}`);

        // Process files
        for (let i = 0; i < files.length; i++) {
            try {
                const file = files[i];
                const bytes = await file.bytes();
                const identifier = await file.getIdentifier().catch(() => null);
                const tags = await file.getTags().catch(() => ({})) || {};

                // Determine filename
                let filename = identifier || tags['original-name'] || `file_${i + 1}`;
                const { ext } = parse(filename);
                
                if (!ext) {
                    const detectedExt = MIME_TO_EXT[tags['content-type']] || detectExtension(bytes);
                    if (detectedExt) filename += detectedExt;
                }

                // Save file
                const safeName = filename.replace(/[<>:"/\\|?*]/g, '_');
                const dest = join(outDir, safeName);
                writeFileSync(dest, Buffer.from(bytes));
                
                console.log(`✓ ${safeName} (${bytes.length} bytes)`);
                
            } catch (err: any) {
                console.error(`Error with file ${i + 1}: ${err.message}`);
            }
        }
        
        console.log(`\n${'='.repeat(50)}\n✓ Complete!`);
        
    } catch (error: any) {
        console.error(`\nError: ${error.message}`);
        process.exit(1);
    }
}

main().catch(console.error);