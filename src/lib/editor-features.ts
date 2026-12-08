import { EXPERIMENTAL_TableFeature, type LexicalEditorProps } from '@payloadcms/richtext-lexical'

/** Rich-text features of every editor; markdown imports use the same set. */
export const editorFeatures: NonNullable<LexicalEditorProps['features']> = ({ defaultFeatures }) => [
  ...defaultFeatures,
  EXPERIMENTAL_TableFeature(),
]
