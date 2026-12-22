import { parse } from 'react-native-svg';
import { inlineStyles } from 'react-native-svg/css';

it('applies a class selector to the matching SVG page only', () => {
  const icon = parse(
    '<svg><style>path.page {fill: #519077}</style><path class="page" d="M0 1h2"/><path d="M1 0h1"/></svg>',
    inlineStyles,
  );
  const [, page, cover] = icon?.children ?? [];
  expect(page).toMatchObject({ props: { style: { fill: '#519077' } } });
  expect(cover).toBeDefined();
  expect(cover).not.toHaveProperty('props.style.fill');
});
