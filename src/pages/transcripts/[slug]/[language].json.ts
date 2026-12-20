import type { APIRoute, GetStaticPaths } from 'astro';
import { podcasts, type TranscriptLang } from '../../../data/podcasts';
import { availableLangs, getTranscriptContent } from '../../../lib/podcasts';

export const getStaticPaths = (() =>
  podcasts.flatMap(({ slug }) => {
    const langs = availableLangs(slug);
    return langs.length > 1 ? langs.map((language) => ({ params: { slug, language } })) : [];
  })) satisfies GetStaticPaths;

export const GET: APIRoute = ({ params }) =>
  Response.json(getTranscriptContent(params.slug!, params.language as TranscriptLang));
