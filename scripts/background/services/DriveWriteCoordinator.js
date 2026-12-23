export class DriveWriteCoordinator {
  constructor() {
    this.tail = Promise.resolve();
    this.revision = 0;
  }

  getRevision() {
    return this.revision;
  }

  noteWrite() {
    this.revision += 1;
  }

  async runExclusive(operation) {
    const previous = this.tail;
    let release;
    this.tail = new Promise(resolve => {
      release = resolve;
    });

    await previous;
    try {
      return await operation();
    } finally {
      release();
    }
  }
}
