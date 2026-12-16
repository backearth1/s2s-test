const COMPLETE_TAG = /[（(【[]([^）)】\]]{1,60})[）)】\]]/g;
const OPEN_TAG = /[（(【[]/;

export interface ActionTagResult {
  text: string;
  actions: string[];
}

export class ActionTagStream {
  private buffer = '';

  feed(delta: string): ActionTagResult {
    this.buffer += delta;
    return this.drain(false);
  }

  flush(): ActionTagResult {
    return this.drain(true);
  }

  private drain(flush: boolean): ActionTagResult {
    let text = '';
    const actions: string[] = [];
    let cursor = 0;
    COMPLETE_TAG.lastIndex = 0;

    let match = COMPLETE_TAG.exec(this.buffer);
    while (match !== null) {
      text += this.buffer.slice(cursor, match.index);
      const tag = match[1].trim();
      if (tag.length >= 2 && tag.length <= 40) {
        actions.push(tag);
      }
      cursor = match.index + match[0].length;
      match = COMPLETE_TAG.exec(this.buffer);
    }

    const rest = this.buffer.slice(cursor);
    if (flush) {
      this.buffer = '';
      return { text: text + rest, actions };
    }

    const openIndex = rest.search(OPEN_TAG);
    if (openIndex >= 0) {
      text += rest.slice(0, openIndex);
      this.buffer = rest.slice(openIndex);
    } else {
      text += rest;
      this.buffer = '';
    }
    return { text, actions };
  }
}
