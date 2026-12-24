// Has the markup of YTM's own icons, goes into a yt-icon-button
export const PlayerIcon = (props: { path: string }) => (
  <span class="yt-icon-shape style-scope yt-icon yt-spec-icon-shape">
    <div
      style={{
        width: '100%',
        height: '100%',
        display: 'block',
        fill: 'currentcolor',
      }}
    >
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
  </span>
);
