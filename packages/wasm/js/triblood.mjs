// Thin JavaScript wrapper over the triblood WebAssembly module.
//
//   import { Triblood } from './triblood.mjs'
//   const tb = await Triblood.load(fetch('triblood.wasm'))
//   tb.addressFromPrivateKey(key)
//
// Every method takes and returns `0x` hex strings or plain strings. Nothing
// here touches the network: the extension keeps its own transport.

const ERRORS = {
  '-1': 'bad argument',
  '-2': 'invalid private key',
  '-3': 'signing failed',
  '-4': 'bad encoding',
  '-5': 'output buffer too small',
}

const HEX = '0123456789abcdef'

function toBytes(value) {
  if (value instanceof Uint8Array) return value
  if (typeof value !== 'string') throw new TypeError('expected bytes or a 0x string')
  const text = value.startsWith('0x') || value.startsWith('0X') ? value.slice(2) : value
  if (text.length % 2 !== 0) throw new TypeError('hex string has an odd length')
  const out = new Uint8Array(text.length / 2)
  for (let i = 0; i < out.length; i++) out[i] = parseInt(text.slice(i * 2, i * 2 + 2), 16)
  return out
}

function toHex(bytes) {
  let out = '0x'
  for (const b of bytes) out += HEX[b >> 4] + HEX[b & 15]
  return out
}

const encoder = new TextEncoder()
const decoder = new TextDecoder()

export class Triblood {
  #exports
  #allocations

  constructor(exports) {
    this.#exports = exports
    this.#allocations = []
    exports.__wasm_call_ctors?.()
  }

  /** Load from bytes, a Response, or a promise for either. */
  static async load(source) {
    const resolved = await source
    let bytes
    if (resolved instanceof Response) bytes = new Uint8Array(await resolved.arrayBuffer())
    else if (resolved instanceof ArrayBuffer) bytes = new Uint8Array(resolved)
    else bytes = resolved
    const { instance } = await WebAssembly.instantiate(bytes, {})
    return new Triblood(instance.exports)
  }

  #memory() {
    return new Uint8Array(this.#exports.memory.buffer)
  }

  #alloc(size) {
    const length = Math.max(size, 1)
    const pointer = this.#exports.blood_alloc(length, 16) >>> 0
    if (pointer === 0) throw new Error('triblood: out of memory')
    this.#allocations.push([pointer, length])
    return pointer
  }

  #put(value) {
    const bytes = value instanceof Uint8Array ? value : encoder.encode(value)
    const pointer = this.#alloc(bytes.length)
    this.#memory().set(bytes, pointer)
    return [pointer, bytes.length]
  }

  #take(pointer, length) {
    return this.#memory().slice(pointer, pointer + length)
  }

  #release() {
    for (const [pointer, length] of this.#allocations) this.#exports.blood_free(pointer, length)
    this.#allocations = []
  }

  #call(name, body) {
    try {
      const code = body()
      if (typeof code === 'number' && code < 0) {
        throw new Error(`triblood.${name}: ${ERRORS[String(code)] ?? 'error ' + code}`)
      }
      return code
    } finally {
      this.#release()
    }
  }

  /** keccak-256 of bytes or a hex string. */
  keccak256(data) {
    return this.#call('keccak256', () => {
      const [p, n] = this.#put(toBytes(data))
      const out = this.#alloc(32)
      const rc = this.#exports.tb_keccak256(p, n, out, 32)
      return rc < 0 ? rc : toHex(this.#take(out, 32))
    })
  }

  /** keccak-256 of a UTF-8 string, like `ethers.id`. */
  id(text) {
    return this.#call('id', () => {
      const [p, n] = this.#put(text)
      const out = this.#alloc(32)
      const rc = this.#exports.tb_keccak256(p, n, out, 32)
      return rc < 0 ? rc : toHex(this.#take(out, 32))
    })
  }

  /** The checksummed address for a 32-byte private key. */
  addressFromPrivateKey(key) {
    return this.#call('addressFromPrivateKey', () => {
      const [kp, kn] = this.#put(toBytes(key))
      const out = this.#alloc(20)
      const rc = this.#exports.tb_address_from_private(kp, kn, out, 20)
      if (rc < 0) return rc
      return this.#checksum(this.#take(out, 20))
    })
  }

  #checksum(address) {
    const [p, n] = this.#put(address)
    const out = this.#alloc(64)
    const written = this.#exports.tb_checksum_address(p, n, out, 64)
    if (written < 0) return written
    return decoder.decode(this.#take(out, written))
  }

  /** EIP-55 checksum text for an address. */
  checksumAddress(address) {
    return this.#call('checksumAddress', () => this.#checksum(toBytes(address)))
  }

  /** Sign a message the way `personal_sign` does. */
  signMessage(key, message) {
    return this.#call('signMessage', () => {
      const [kp, kn] = this.#put(toBytes(key))
      const [mp, mn] = this.#put(typeof message === 'string' ? message : toBytes(message))
      const out = this.#alloc(65)
      const rc = this.#exports.tb_personal_sign(kp, kn, mp, mn, out, 65)
      return rc < 0 ? rc : toHex(this.#take(out, 65))
    })
  }

  /** The address behind a personal-sign signature. */
  recoverMessageAddress(message, signature) {
    return this.#call('recoverMessageAddress', () => {
      const [mp, mn] = this.#put(typeof message === 'string' ? message : toBytes(message))
      const [sp, sn] = this.#put(toBytes(signature))
      const out = this.#alloc(20)
      const rc = this.#exports.tb_recover_message_address(mp, mn, sp, sn, out, 20)
      if (rc < 0) return rc
      return this.#checksum(this.#take(out, 20))
    })
  }

  /** Whether `signature` is `address`'s signature over `message`. */
  verifyMessage(message, signature, address) {
    return this.#call('verifyMessage', () => {
      const [mp, mn] = this.#put(typeof message === 'string' ? message : toBytes(message))
      const [sp, sn] = this.#put(toBytes(signature))
      const [ap, an] = this.#put(toBytes(address))
      const rc = this.#exports.tb_verify_message(mp, mn, sp, sn, ap, an)
      return rc < 0 ? rc : rc === 1
    })
  }

  /** A BIP-39 phrase for 16 to 32 bytes of entropy. */
  mnemonicFromEntropy(entropy) {
    return this.#call('mnemonicFromEntropy', () => {
      const [p, n] = this.#put(toBytes(entropy))
      const out = this.#alloc(256)
      const written = this.#exports.tb_mnemonic_from_entropy(p, n, out, 256)
      return written < 0 ? written : decoder.decode(this.#take(out, written))
    })
  }

  /** A fresh phrase, using the platform's own entropy. */
  createMnemonic(words = 12) {
    const bits = { 12: 16, 15: 20, 18: 24, 21: 28, 24: 32 }[words]
    if (!bits) throw new TypeError('a phrase has 12, 15, 18, 21 or 24 words')
    const entropy = new Uint8Array(bits)
    crypto.getRandomValues(entropy)
    return this.mnemonicFromEntropy(entropy)
  }

  /** Whether a phrase is in the wordlist and its checksum holds. */
  mnemonicIsValid(phrase) {
    return this.#call('mnemonicIsValid', () => {
      const [p, n] = this.#put(phrase)
      const rc = this.#exports.tb_mnemonic_is_valid(p, n)
      return rc < 0 ? rc : rc === 1
    })
  }

  /** The private key at `m/44'/60'/0'/0/index`. */
  keyFromPhrase(phrase, index = 0) {
    return this.#call('keyFromPhrase', () => {
      const [p, n] = this.#put(phrase)
      const out = this.#alloc(32)
      const rc = this.#exports.tb_key_from_phrase(p, n, index, out, 32)
      return rc < 0 ? rc : toHex(this.#take(out, 32))
    })
  }

  /** The account at `m/44'/60'/0'/0/index`. */
  accountFromPhrase(phrase, index = 0) {
    const privateKey = this.keyFromPhrase(phrase, index)
    return { privateKey, address: this.addressFromPrivateKey(privateKey) }
  }

  /** Selector and arguments for a call: `encodeCall('transfer(address,uint256)', [to, amount])`. */
  encodeCall(signature, args = []) {
    return this.#call('encodeCall', () => {
      const [sp, sn] = this.#put(signature)
      const [ap, an] = this.#put(JSON.stringify(args.map(normalize)))
      const out = this.#alloc(8192)
      const written = this.#exports.tb_encode_call(sp, sn, ap, an, out, 8192)
      return written < 0 ? written : toHex(this.#take(out, written))
    })
  }

  /** Decode call output: `decodeResult('(uint256,string)', data)`. */
  decodeResult(spec, data) {
    return this.#call('decodeResult', () => {
      const [sp, sn] = this.#put(spec)
      const [dp, dn] = this.#put(toBytes(data))
      const out = this.#alloc(16384)
      const written = this.#exports.tb_decode_result_json(sp, sn, dp, dn, out, 16384)
      return written < 0 ? written : JSON.parse(decoder.decode(this.#take(out, written)))
    })
  }

  /** Sign a transaction. Quantities may be numbers, bigints or hex strings. */
  signTransaction(key, tx) {
    return this.#call('signTransaction', () => {
      const payload = {}
      for (const [field, value] of Object.entries(tx)) {
        payload[field] = field === 'to' || field === 'data' ? value : normalize(value)
      }
      if (payload.type === undefined) payload.type = payload.gasPrice !== undefined ? 0 : 2
      const [pp, pn] = this.#put(JSON.stringify(payload))
      const [kp, kn] = this.#put(toBytes(key))
      const out = this.#alloc(131072)
      const written = this.#exports.tb_sign_transaction_json(pp, pn, kp, kn, out, 131072)
      return written < 0 ? written : toHex(this.#take(out, written))
    })
  }

  /** The hash of raw signed transaction bytes. */
  transactionHash(raw) {
    return this.#call('transactionHash', () => {
      const [p, n] = this.#put(toBytes(raw))
      const out = this.#alloc(32)
      const rc = this.#exports.tb_transaction_hash(p, n, out, 32)
      return rc < 0 ? rc : toHex(this.#take(out, 32))
    })
  }

  /** The digest of an `eth_signTypedData_v4` payload. */
  typedDataDigest(payload) {
    return this.#call('typedDataDigest', () => {
      const [p, n] = this.#put(typeof payload === 'string' ? payload : JSON.stringify(payload))
      const out = this.#alloc(32)
      const rc = this.#exports.tb_typed_data_digest(p, n, out, 32)
      return rc < 0 ? rc : toHex(this.#take(out, 32))
    })
  }

  /** Sign an `eth_signTypedData_v4` payload. */
  signTypedData(key, payload) {
    return this.#call('signTypedData', () => {
      const [p, n] = this.#put(typeof payload === 'string' ? payload : JSON.stringify(payload))
      const [kp, kn] = this.#put(toBytes(key))
      const out = this.#alloc(65)
      const rc = this.#exports.tb_sign_typed_data_json(p, n, kp, kn, out, 65)
      return rc < 0 ? rc : toHex(this.#take(out, 65))
    })
  }
}

/** Numbers and bigints travel as hex strings so nothing loses precision. */
function normalize(value) {
  if (typeof value === 'bigint') return '0x' + value.toString(16)
  if (typeof value === 'number') {
    if (!Number.isSafeInteger(value)) throw new TypeError('use a bigint for large values')
    return '0x' + value.toString(16)
  }
  if (Array.isArray(value)) return value.map(normalize)
  return value
}

export { toBytes, toHex }
