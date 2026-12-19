import { useNavigation, NavigationProp } from '@react-navigation/native';
import type { RootStackParamList } from '../../../navigation/AppNavigator';

import { useSignupReview, useRole } from '@ledova/shared';
import { orderSubmissionSession } from '../../../services/orderSubmissions';
import { randomUUID } from 'expo-crypto';

export const useReview = () => {
  const navigation = useNavigation<NavigationProp<RootStackParamList>>();
  const { role } = useRole();

  return useSignupReview(
    role,
    (guard) => {
      guard();
      navigation.reset({
        index: 0,
        routes: [{ name: 'MainApp' }],
      });
    },
    orderSubmissionSession,
    randomUUID,
  );
};
