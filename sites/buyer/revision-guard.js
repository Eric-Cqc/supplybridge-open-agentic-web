/** Prevent async peer responses or pending write confirmations from using stale mandate inputs. */
export class InputRevisionGuard {
  #revision = 0;
  get revision(){ return this.#revision; }
  invalidate(){ this.#revision += 1; return this.#revision; }
  capture(fingerprint){ return Object.freeze({revision:this.#revision,fingerprint}); }
  isCurrent(token,currentFingerprint){
    return !!token && token.revision===this.#revision && token.fingerprint===currentFingerprint;
  }
}
