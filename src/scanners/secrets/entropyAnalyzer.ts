/**
 * Entropy Analyzer
 * Calculates Shannon entropy to detect high-entropy strings (likely secrets)
 */
export class EntropyAnalyzer {
  /**
   * Calculate Shannon entropy of a string
   * Higher entropy = more random = more likely to be a secret
   */
  calculate(str: string): number {
    if (!str || str.length === 0) {
      return 0;
    }

    const len = str.length;
    const frequencies = new Map<string, number>();

    // Count character frequencies
    for (const char of str) {
      frequencies.set(char, (frequencies.get(char) || 0) + 1);
    }

    // Calculate entropy
    let entropy = 0;
    for (const freq of frequencies.values()) {
      const p = freq / len;
      entropy -= p * Math.log2(p);
    }

    return entropy;
  }

  /**
   * Check if string has high entropy (likely a secret)
   */
  isHighEntropy(str: string, threshold: number = 4.5): boolean {
    return this.calculate(str) >= threshold;
  }

  /**
   * Get entropy category
   */
  getCategory(entropy: number): 'very-low' | 'low' | 'medium' | 'high' | 'very-high' {
    if (entropy < 2.0) return 'very-low';
    if (entropy < 3.5) return 'low';
    if (entropy < 4.5) return 'medium';
    if (entropy < 5.5) return 'high';
    return 'very-high';
  }

  /**
   * Calculate entropy for base64 strings
   */
  calculateBase64Entropy(str: string): number {
    // Base64 uses 64 characters, so theoretical max entropy is log2(64) = 6
    // Normalize to 0-1 scale
    const entropy = this.calculate(str);
    return Math.min(1, entropy / 6);
  }
}
