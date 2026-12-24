import type { VideoDetails } from './original-song';

interface NextResponse {
  engagementPanels?: {
    engagementPanelSectionListRenderer?: {
      content?: {
        structuredDescriptionContentRenderer?: {
          items?: {
            expandableVideoDescriptionBodyRenderer?: {
              attributedDescriptionBodyText?: { content?: string };
            };
            horizontalCardListRenderer?: {
              cards?: {
                videoAttributeViewModel?: {
                  title?: string;
                  subtitle?: string;
                  secondarySubtitle?: { content?: string };
                };
              }[];
            };
          }[];
        };
      };
    };
  }[];
}

/**
 * The description of a video and the songs in it. YouTube Music leaves both
 * out, so this asks for the video's page on the normal site.
 */
export const fetchVideoDetails = async (
  videoId: string,
): Promise<VideoDetails> => {
  const response = await fetch(
    '/\u0079\u006f\u0075\u0074\u0075\u0062\u0065i/v1/next?prettyPrint=false',
    {
      method: 'POST',
      credentials: 'omit',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        videoId,
        context: {
          client: { clientName: 'WEB', clientVersion: '2.20250101.00.00' },
        },
      }),
    },
  );
  if (!response.ok) throw new Error(`bad HTTPStatus(${response.status})`);

  const data = (await response.json()) as NextResponse;
  const items = (data.engagementPanels ?? []).flatMap(
    (panel) =>
      panel.engagementPanelSectionListRenderer?.content
        ?.structuredDescriptionContentRenderer?.items ?? [],
  );

  return {
    description:
      items
        .map(
          (item) =>
            item.expandableVideoDescriptionBodyRenderer
              ?.attributedDescriptionBodyText?.content,
        )
        .find(Boolean) ?? '',
    credits: items
      .flatMap((item) => item.horizontalCardListRenderer?.cards ?? [])
      .flatMap(({ videoAttributeViewModel: song }) =>
        // Only songs have an album there, people don't
        song?.title && song.subtitle && song.secondarySubtitle?.content
          ? [{ title: song.title, artist: song.subtitle }]
          : [],
      ),
  };
};
