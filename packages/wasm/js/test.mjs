// Compares the WebAssembly build against ethers v6.
//
//   blood build triblood.wasm --target wasm32-unknown-unknown --emit cdylib -o triblood.wasm
//   npm install && node test.mjs ../../../triblood.wasm

import fs from 'node:fs'
import { ethers } from 'ethers'
import { Triblood } from './triblood.mjs'

const wasmPath = process.argv[2] ?? 'triblood.wasm'
const tb = await Triblood.load(new Uint8Array(fs.readFileSync(wasmPath)))

let passed = 0
let failed = 0
function check(name, got, want) {
  if (String(got).toLowerCase() === String(want).toLowerCase()) {
    passed++
    console.log('  ok   ' + name)
  } else {
    failed++
    console.log(`  FAIL ${name}\n       got  ${got}\n       want ${want}`)
  }
}

const KEY = '0x0000000000000000000000000000000000000000000000000000000000000001'
const wallet = new ethers.Wallet(KEY)
const PHRASE = ethers.Mnemonic.fromEntropy(new Uint8Array(16)).phrase

check('keccak256', tb.keccak256(ethers.toUtf8Bytes('abc')), ethers.keccak256(ethers.toUtf8Bytes('abc')))
check('id', tb.id('Transfer(address,address,uint256)'), ethers.id('Transfer(address,address,uint256)'))
check('addressFromPrivateKey', tb.addressFromPrivateKey(KEY), wallet.address)
check('checksumAddress', tb.checksumAddress('0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'), ethers.getAddress('0xa0b86991c6218b36c1d19d4a2e9eb0ce3606eb48'))

const MESSAGE = 'Hello, Ethereum!'
const signature = tb.signMessage(KEY, MESSAGE)
check('signMessage', signature, await wallet.signMessage(MESSAGE))
check('recoverMessageAddress', tb.recoverMessageAddress(MESSAGE, signature), ethers.verifyMessage(MESSAGE, signature))
check('verifyMessage true', tb.verifyMessage(MESSAGE, signature, wallet.address), true)
check('verifyMessage false', tb.verifyMessage('Hello, Ethereum?', signature, wallet.address), false)

check('mnemonicFromEntropy', tb.mnemonicFromEntropy(new Uint8Array(16)), PHRASE)
check('mnemonicIsValid', tb.mnemonicIsValid(PHRASE), true)
check('mnemonicIsValid rejects', tb.mnemonicIsValid('abandon abandon about'), false)
check('createMnemonic is valid', tb.mnemonicIsValid(tb.createMnemonic(24)), true)
for (const index of [0, 1, 5]) {
  const account = tb.accountFromPhrase(PHRASE, index)
  const want = ethers.HDNodeWallet.fromPhrase(PHRASE, '', `m/44'/60'/0'/0/${index}`)
  check(`accountFromPhrase ${index} key`, account.privateKey, want.privateKey)
  check(`accountFromPhrase ${index} address`, account.address, want.address)
}

const iface = new ethers.Interface(['function transfer(address,uint256)', 'function balanceOf(address) view returns (uint256)'])
check(
  'encodeCall transfer',
  tb.encodeCall('transfer(address,uint256)', ['0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', 1000000n]),
  iface.encodeFunctionData('transfer', ['0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', 1000000n]),
)
check(
  'encodeCall balanceOf',
  tb.encodeCall('balanceOf(address)', ['0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045']),
  iface.encodeFunctionData('balanceOf', ['0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045']),
)
const coder = ethers.AbiCoder.defaultAbiCoder()
check(
  'decodeResult',
  JSON.stringify(tb.decodeResult('(uint256,string,address)', coder.encode(['uint256', 'string', 'address'], [7n, 'seven', '0x0000000000000000000000000000000000000007']))),
  JSON.stringify(['0x7', 'seven', '0x0000000000000000000000000000000000000007']),
)

const tx1559 = { type: 2, chainId: 1, nonce: 7, maxPriorityFeePerGas: 1500000000n, maxFeePerGas: 30000000000n, gasLimit: 21000, to: '0x3535353535353535353535353535353535353535', value: ethers.parseEther('0.01'), data: '0x' }
const raw1559 = tb.signTransaction(KEY, tx1559)
check('signTransaction (1559)', raw1559, await wallet.signTransaction(tx1559))
check('transactionHash', tb.transactionHash(raw1559), ethers.Transaction.from(await wallet.signTransaction(tx1559)).hash)

const legacyKey = '0x4646464646464646464646464646464646464646464646464646464646464646'
const legacyWallet = new ethers.Wallet(legacyKey)
const txLegacy = { type: 0, chainId: 1, nonce: 9, gasPrice: 20000000000n, gasLimit: 21000, to: '0x3535353535353535353535353535353535353535', value: ethers.parseEther('1'), data: '0x' }
check('signTransaction (legacy)', tb.signTransaction(legacyKey, txLegacy), await legacyWallet.signTransaction(txLegacy))

const txCall = { type: 2, chainId: 1, nonce: 0, maxPriorityFeePerGas: 1000000000n, maxFeePerGas: 50000000000n, gasLimit: 100000, to: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48', value: 0n, data: tb.encodeCall('transfer(address,uint256)', ['0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', 1000000n]) }
check('signTransaction (contract call)', tb.signTransaction(KEY, txCall), await wallet.signTransaction(txCall))

const domain = { name: 'Ether Mail', version: '1', chainId: 1, verifyingContract: '0xCcCCccccCCCCcCCCCCCcCcCccCcCCCcCcccccccC' }
const types = {
  Person: [{ name: 'name', type: 'string' }, { name: 'wallet', type: 'address' }],
  Mail: [{ name: 'from', type: 'Person' }, { name: 'to', type: 'Person' }, { name: 'contents', type: 'string' }],
}
const message = {
  from: { name: 'Cow', wallet: '0xCD2a3d9F938E13CD947Ec05AbC7FE734Df8DD826' },
  to: { name: 'Bob', wallet: '0xbBbBBBBbbBBBbbbBbbBbbbbBBbBbbbbBbBbbBBbB' },
  contents: 'Hello, Bob!',
}
const payload = { domain, types, primaryType: 'Mail', message }
check('typedDataDigest', tb.typedDataDigest(payload), ethers.TypedDataEncoder.hash(domain, types, message))
check('signTypedData', tb.signTypedData(KEY, payload), await wallet.signTypedData(domain, types, message))

const permitDomain = { name: 'USD Coin', version: '2', chainId: 1, verifyingContract: '0xA0b86991c6218b36c1d19D4a2e9Eb0cE3606eB48' }
const permitTypes = { Permit: [{ name: 'owner', type: 'address' }, { name: 'spender', type: 'address' }, { name: 'value', type: 'uint256' }, { name: 'nonce', type: 'uint256' }, { name: 'deadline', type: 'uint256' }] }
const permitMessage = { owner: '0xd8dA6BF26964aF9D7eEd9e03E53415D37aA96045', spender: wallet.address, value: 1000000n, nonce: 0n, deadline: 1800000000n }
check(
  'permit digest',
  tb.typedDataDigest({ domain: permitDomain, types: permitTypes, primaryType: 'Permit', message: { ...permitMessage, value: '0xf4240', nonce: '0x0', deadline: '0x6b49d200' } }),
  ethers.TypedDataEncoder.hash(permitDomain, permitTypes, permitMessage),
)

let rejected = false
try { tb.addressFromPrivateKey('0x' + '00'.repeat(32)) } catch { rejected = true }
check('a zero private key is refused', rejected, true)

console.log(`\n${passed} passed, ${failed} failed`)
process.exit(failed === 0 ? 0 : 1)
