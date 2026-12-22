import Svg, { Path } from 'react-native-svg';
import { useAppTheme } from '../contexts';

export function LogoMark({ width }: { width: number }) {
  const { cover, page } = useAppTheme().colors.logo;
  return (
    <Svg width={width} height={width} viewBox="0 0 100 100" accessible={false}>
      <Path d="M4 17Q25 15 45 30V95Q28 82 4 82Z" fill={cover} />
      <Path d="M55 30Q69 10 87 5V49Q87 58 79 61Q63 68 55 80Z" fill={page} />
      <Path d="M55 95Q72 71 97 69V82Q73 82 55 95Z" fill={cover} />
    </Svg>
  );
}
