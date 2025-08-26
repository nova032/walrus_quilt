import { getFullnodeUrl, SuiClient } from '@mysten/sui/client';
import { Ed25519Keypair, } from '@mysten/sui/keypairs/ed25519';
import { WalrusClient } from '@mysten/walrus'; 
import * as dotenv from 'dotenv';
dotenv.config();

type network_type = "mainnet" | "testnet" ;

const MNEMONICS = process.env.MNEMONICS || "";
const NETWORK  = process.env.NETWORK as network_type;
const ADDRESS = process.env.ADDRESS || "";

const getExecStuff = () => {
    const keypair = Ed25519Keypair.deriveKeypair(MNEMONICS);
    const client = new SuiClient({
        url: getFullnodeUrl(NETWORK),
        network: NETWORK,
    }).$extend(WalrusClient.experimental_asClientExtension({
        uploadRelay: {
			host: 'https://upload-relay.testnet.walrus.space',
			sendTip: {
				max: 1_000,
			},
		},
    }));

    // Configure WalrusClient with increased timeout and more resilient options
    const walrusClient = new WalrusClient({ 
        network: 'testnet', 
        suiClient: client,
        storageNodeClientOptions: {
            timeout: 60000, // 60 seconds timeout for storage node requests
            onError: (err) => console.warn('Storage node error:', err.message)
        },
      //  Disable upload relay since we can't find the correct URL
        uploadRelay: {
            host: 'https://upload-relay.testnet.walrus.space',
            sendTip: { max: 1000 } // Maximum tip amount in MIST
        }
    });
    return { keypair, client, walrusClient };
}
export default getExecStuff;