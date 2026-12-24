/**
 * VolumeFader
 * Sophisticated Media Volume Fading
 *
 * Requires browser support for:
 * - HTMLMediaElement (or anything else with a 0…1 `volume`)
 * - ES6
 *
 * Does not depend on any third-party library.
 *
 * License: MIT
 *
 * Nick Schwarzenberg
 * v0.2.0, 07/2016
 */

// Internal utility: check if value is a valid volume level and throw if not
const validateVolumeLevel = (value: number) => {
  // Number between 0 and 1?
  if (!Number.isNaN(value) && value >= 0 && value <= 1) {
    // Yup, that's fine
  } else {
    // Abort and throw an exception
    throw new TypeError('Number between 0 and 1 expected as volume!');
  }
};

/** What a fader controls: a media element, or a gain applied elsewhere. */
export interface VolumeControl {
  volume: number;
}

// Fades run on a timer: requestAnimationFrame stops while the page is hidden
// (minimized window), which left the video stuck at volume 0
const UPDATE_INTERVAL_MS = 10;

interface VolumeFaderOptions {
  /**
   * either 'linear', 'logarithmic' or a positive number in dB (default: logarithmic)
   */
  fadeScaling?: string | number;
  /**
   * time in milliseconds to complete a fade (default: 1000 ms)
   */
  fadeDuration?: number;
}

interface VolumeFade {
  volume: {
    start: number;
    end: number;
  };
  time: {
    start: number;
    end: number;
  };
  callback?: () => void;
}

// Main class
export class VolumeFader {
  private readonly media: VolumeControl;
  private scale: {
    internalToVolume: (level: number) => number;
    volumeToInternal: (level: number) => number;
  };
  private fadeDuration: number = 1000;
  private active: boolean = false;
  private fade: VolumeFade | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;

  /**
   * VolumeFader Constructor
   *
   * @param media {VolumeControl} - media element (or gain) to be controlled
   * @param options {Object} - an object with optional settings
   * @throws {TypeError} if options.fadeScaling or options.fadeDuration are invalid
   *
   */
  constructor(media: VolumeControl, options: VolumeFaderOptions) {
    // Passed something with a volume?
    if (media && typeof media.volume === 'number') {
      // Save reference to media element
      this.media = media;
    } else {
      // Abort and throw an exception
      throw new TypeError('Media element or volume control expected!');
    }

    // Make sure options is an object
    options = options || {};

    // Linear volume fading?
    if (options.fadeScaling === 'linear') {
      // Pass levels unchanged
      this.scale = {
        internalToVolume: (level: number) => level,
        volumeToInternal: (level: number) => level,
      };
    }
    // No linear, but logarithmic fading…
    else {
      let dynamicRange: number;

      // Default dynamic range?
      if (
        options.fadeScaling === undefined ||
        options.fadeScaling === 'logarithmic'
      ) {
        // Set default of 60 dB
        dynamicRange = 3;
      }
      // Custom dynamic range?
      else if (
        typeof options.fadeScaling === 'number' &&
        !Number.isNaN(options.fadeScaling) &&
        options.fadeScaling > 0
      ) {
        // Turn amplitude dB into a multiple of 10 power dB
        dynamicRange = options.fadeScaling / 2 / 10;
      }
      // Unsupported value
      else {
        // Abort and throw exception
        throw new TypeError(
          "Expected 'linear', 'logarithmic' or a positive number as fade scaling preference!",
        );
      }

      // Use exponential/logarithmic scaler for expansion/compression
      this.scale = {
        internalToVolume: (level: number) =>
          this.exponentialScaler(level, dynamicRange),
        volumeToInternal: (level: number) =>
          this.logarithmicScaler(level, dynamicRange),
      };
    }

    // Fade duration given?
    if (options.fadeDuration === undefined) {
      // Set default fade duration (1000 ms)
      this.fadeDuration = 1000;
    } else {
      // Try to set given fade duration (will throw if invalid)
      this.setFadeDuration(options.fadeDuration);
    }

    // Indicate that fader is not active yet
    this.active = false;
  }

  /**
   * Re(start) the update cycle.
   * (this.active must be truthy for volume updates to take effect)
   *
   * @return {Object} VolumeFader instance for chaining
   */
  start() {
    // Set fader to be active
    this.active = true;

    // Start by running the update method
    this.updateVolume();

    // Return instance for chaining
    return this;
  }

  /**
   * Stop the update cycle.
   * (interrupting any fade)
   *
   * @return {Object} VolumeFader instance for chaining
   */
  stop() {
    // Set fader to be inactive
    this.active = false;
    clearTimeout(this.timer);

    // Return instance for chaining
    return this;
  }

  /**
   * Set fade duration.
   * (used for future calls to fadeTo)
   *
   * @param {Number} fadeDuration - fading length in milliseconds
   * @throws {TypeError} if fadeDuration is not a number, or a negative one
   * @return {Object} VolumeFader instance for chaining
   */
  setFadeDuration(fadeDuration: number) {
    // If duration is a valid number ≥ 0 (0: no fade, the volume just jumps)
    if (!Number.isNaN(fadeDuration) && fadeDuration >= 0) {
      // Set fade duration
      this.fadeDuration = fadeDuration;
    } else {
      // Abort and throw an exception
      throw new TypeError('Positive number expected as fade duration!');
    }

    // Return instance for chaining
    return this;
  }

  /**
   * Define a new fade and start fading.
   *
   * @param {Number} targetVolume - level to fade to in the range 0…1
   * @param {Function} callback - (optional) function to be called when fade is complete
   * @throws {TypeError} if targetVolume is not in the range 0…1
   * @return {Object} VolumeFader instance for chaining
   */
  fadeTo(targetVolume: number, callback?: () => void) {
    // Validate volume and throw if invalid
    validateVolumeLevel(targetVolume);

    // Define new fade
    this.fade = {
      // Volume start and end point on internal fading scale
      volume: {
        start: this.scale.volumeToInternal(this.media.volume),
        end: this.scale.volumeToInternal(targetVolume),
      },
      // Time start and end point
      time: {
        start: Date.now(),
        end: Date.now() + this.fadeDuration,
      },
      // Optional callback function
      callback,
    };

    // Start fading
    this.start();

    // Return instance for chaining
    return this;
  }

  /**
   * Internal: Update media volume.
   * (calls itself through a timer)
   */
  updateVolume() {
    clearTimeout(this.timer);

    // Fader active and fade available to process?
    if (this.active && this.fade) {
      // Get current time
      const now = Date.now();

      // Time left for fading?
      if (now < this.fade.time.end) {
        // Compute current fade progress
        const progress =
          (now - this.fade.time.start) /
          (this.fade.time.end - this.fade.time.start);

        // Compute current level on internal scale
        const level =
          (progress * (this.fade.volume.end - this.fade.volume.start)) + this.fade.volume.start;

        // Map fade level to volume level and apply it to media element
        this.media.volume = this.scale.internalToVolume(level);

        // Schedule next update
        this.timer = setTimeout(() => this.updateVolume(), UPDATE_INTERVAL_MS);
      } else {
        // Time is up, jump to target volume
        this.media.volume = this.scale.internalToVolume(this.fade.volume.end);

        // Set fader to be inactive
        this.active = false;

        // Done, call back (if callable)
        if (typeof this.fade.callback === 'function') this.fade.callback();

        // Clear fade
        this.fade = undefined;
      }
    }
  }

  /**
   * Internal: Exponential scaler with dynamic range limit.
   *
   * @param {Number} input - logarithmic input level to be expanded (float, 0…1)
   * @param {Number} dynamicRange - expanded output range, in multiples of 10 dB (float, 0…∞)
   * @return {Number} - expanded level (float, 0…1)
   */
  exponentialScaler(input: number, dynamicRange: number) {
    // Special case: make zero (or any falsy input) return zero
    if (input === 0) {
      // Since the dynamic range is limited,
      // allow a zero to produce a plain zero instead of a small faction
      // (audio would not be recognized as silent otherwise)
      return 0;
    }

    // Scale 0…1 to minus something × 10 dB
    input = (input - 1) * dynamicRange;

    // Compute power of 10
    return 10 ** input;
  }

  /**
   * Internal: Logarithmic scaler with dynamic range limit.
   *
   * @param {Number} input - exponential input level to be compressed (float, 0…1)
   * @param {Number} dynamicRange - coerced input range, in multiples of 10 dB (float, 0…∞)
   * @return {Number} - compressed level (float, 0…1)
   */
  logarithmicScaler(input: number, dynamicRange: number) {
    // Special case: make zero (or any falsy input) return zero
    if (input === 0) {
      // Logarithm of zero would be -∞, which would map to zero anyway
      return 0;
    }

    // Compute base-10 logarithm
    input = Math.log10(input);

    // Scale minus something × 10 dB to 0…1 (clipping at 0)
    return Math.max(1 + (input / dynamicRange), 0);
  }
}
