import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import type { SignedInStackParamList } from '../../navigation/SignedInNavigator';

export function returnToShareholder(
  navigation: NativeStackNavigationProp<SignedInStackParamList>,
  company: string,
  member?: string,
) {
  const previous = navigation.getState()?.routes.at(-2);
  const params = previous?.params;
  if (
    previous?.name !== 'Shareholder' ||
    !params ||
    !('member' in params) ||
    params.company !== company ||
    params.member !== member
  )
    return false;
  navigation.goBack();
  return true;
}
