export function hashCode(str) {
    let hash = 0;
    if (!str || str.length === 0) return hash;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = (hash << 5) - hash + char;
        hash |= 0; // Convert to 32bit integer
    }
    return Math.abs(hash);
}

export function createRNG(seed) {
    let s = typeof seed === 'number' ? seed : hashCode(String(seed));
    
    return {
        next() {
            s |= 0;
            s = (s + 0x6d2b79f5) | 0;
            let t = Math.imul(s ^ (s >>> 15), 1 | s);
            t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
            return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
        },
        range(min, max) {
            return min + this.next() * (max - min);
        },
        int(min, max) {
            return Math.floor(min + this.next() * (max - min + 1));
        },
        pick(arr) {
            if (!arr || arr.length === 0) return undefined;
            return arr[this.int(0, arr.length - 1)];
        }
    };
}
