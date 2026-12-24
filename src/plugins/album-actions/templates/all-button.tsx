export interface AllButtonProps {
  id: string;
  label: string;
  type: 'like' | 'dislike';
  /** Whether the thumb is filled, as on a song that has this already */
  filled: boolean;
  path: string;
  /** How many percent of the songs the button would change */
  share: number;
  onClick: (e: MouseEvent) => void;
}

/** A thumb for the whole album */
export const AllButton = (props: AllButtonProps) => (
  <div class="style-scope">
    <button
      aria-label={props.label}
      aria-pressed="false"
      class="like-menu ytSpecButtonShapeNextHost ytSpecButtonShapeNextText ytSpecButtonShapeNextMono ytSpecButtonShapeNextSizeM ytSpecButtonShapeNextIconButton"
      data-filled={props.filled}
      data-type={props.type}
      id={props.id}
      onClick={(e) => props.onClick(e)}
    >
      <div
        aria-hidden="true"
        class="ytSpecButtonShapeNextIcon"
        style={{
          'color': 'var(--ytmusic-setting-item-toggle-active)',
        }}
      >
        <div
          aria-hidden="true"
          class="ytSpecButtonShapeNextIcon"
          style={{
            'color': 'white',
            'mask': 'linear-gradient(grey, grey)',
            '-webkit-mask': 'linear-gradient(grey, grey)',
            '-webkit-mask-size': `100% ${props.share}%`,
            '-webkit-mask-repeat': 'no-repeat',
            'z-index': 1,
            'position': 'absolute',
          }}
        >
          <div style={{ 'width': '24px', 'height': '24px' }}>
            <svg
              class="style-scope yt-icon"
              preserveAspectRatio="xMidYMid meet"
              style={{
                'pointer-events': 'none',
                'display': 'block',
                'width': '100%',
                'height': '100%',
              }}
              viewBox="0 0 24 24"
            >
              <g class="style-scope yt-icon">
                <path class="style-scope yt-icon" d={props.path} />
              </g>
            </svg>
          </div>
        </div>
        <div style={{ 'width': '24px', 'height': '24px' }}>
          <svg
            class="style-scope yt-icon"
            preserveAspectRatio="xMidYMid meet"
            style={{
              'pointer-events': 'none',
              'display': 'block',
              'width': '100%',
              'height': '100%',
            }}
            viewBox="0 0 24 24"
          >
            <g class="style-scope yt-icon">
              <path class="style-scope yt-icon" d={props.path} />
            </g>
          </svg>
        </div>
      </div>
      <yt-touch-feedback-shape style={{ 'border-radius': 'inherit' }}>
        <div
          aria-hidden="true"
          class="ytSpecTouchFeedbackShapeHost ytSpecTouchFeedbackShapeTouchResponse"
        >
          <div class="ytSpecTouchFeedbackShapeStroke" />
          <div class="ytSpecTouchFeedbackShapeFill" />
        </div>
      </yt-touch-feedback-shape>
    </button>
  </div>
);
