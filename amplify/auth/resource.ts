import { defineAuth } from '@aws-amplify/backend';

export const auth = defineAuth({
  loginWith: {
    email: {
      verificationEmailStyle: 'CODE',
      verificationEmailSubject: 'Verify your Secret Santa, Sorted account',
      verificationEmailBody: (createCode) =>
        `Welcome to Secret Santa, Sorted! Your verification code is ${createCode()}.`,
    },
  },
  userAttributes: {
    preferredUsername: {
      required: false,
      mutable: true,
    },
  },
  groups: ['Organizers', 'Participants'],
});
