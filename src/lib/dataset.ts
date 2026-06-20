export type MessageLabel = 'spam' | 'ham';

export interface Message {
  text: string;
  label: MessageLabel;
}

export const dataset: Message[] = [
  // Spam
  { text: "URGENT! You have won a 1 week FREE membership in our £100000 Prize Jackpot! Txt the word: CLAIM to No: 81010", label: "spam" },
  { text: "Free entry in 2 a wkly comp to win FA Cup final tkts 21st May 2005. Text FA to 87121 to receive entry question(std txt rate)", label: "spam" },
  { text: "WINNER!! As a valued network customer you have been selected to receive a £900 prize reward! To claim call 09061701461. Claim code KL341.", label: "spam" },
  { text: "Had your mobile 11 months or more? U R entitled to Update to the latest colour mobiles with camera for Free! Call The Mobile Update Co FREE on 08002986030", label: "spam" },
  { text: "SIX chances to win CASH! From 100 to 20,000 pounds txt> CSH11 and send to 87575. Cost 150p/day, 6days, 16+ TsandCs apply Reply HL 4 info", label: "spam" },
  { text: "PRIVATE! Your 2003 Account Statement for 07808247860 shows 800 un-redeemed S.I.M. points. Call 08715203649 Identifier Code: 42810 Expires 26/10/04", label: "spam" },
  { text: "You are a winner U have been specially selected 2 receive £1000 cash or a 4* holiday (flights inc) speak to a live operator 2 claim 0871277810810", label: "spam" },
  { text: "England v Macedonia - dont miss the goals/team news. Txt ur national team to 87077 eg ENGLAND to 87077 Try:WALES, SCOTLAND 4txt/£1.20", label: "spam" },
  { text: "Thanks for your subscription to Ringtone UK your mobile will be charged £5/month Please confirm by replying YES or NO", label: "spam" },
  { text: "07732584351 - Rodger Burns - MSG = We tried to call you re your reply to our sms for a free nokia mobile + free camcorder. Please call now 08000930705", label: "spam" },
  { text: "Please call our customer service representative on FREEPHONE 0800 169 6031 between 10am-9pm as you have WON a guaranteed £1000 cash or £5000 prize!", label: "spam" },
  { text: "We know someone who you know that fancies you. Call 09058097218 to find out who. POBox 6, LS15HB 150p", label: "spam" },
  { text: "SMS. ac Sptv: The New Jersey Devils and the Detroit Red Wings play Ice Hockey. Correct or Incorrect? End? Reply END SPTV", label: "spam" },
  { text: "Congrats! 1 year special cinema pass for 2 is yours. Call 09061202152, c.code 4562, must only claim if aged 18+.", label: "spam" },
  { text: "URGENT! We are trying to contact you. Last weekends draw shows that you have won a £900 prize GUARANTEED. Call 09061701911", label: "spam" },
  { text: "Important information regarding your O2 account. You currently have 346 reward points. Claim your rewards today by calling our service line.", label: "spam" },
  { text: "Reply with WIN to 88000 for your chance to win a brand new PlayStation 5. Limited time offer! Text stop to opt out.", label: "spam" },
  { text: "Earn up to $500 per day working from home! No experience needed. Immediate start. Click the link to apply now.", label: "spam" },
  { text: "Loans for any purpose! Approved in 15 mins. Bad credit OK. Call 0800123456 now.", label: "spam" },
  { text: "Get adult content straight to your phone. Text HOT to 6969 to start your 7-day free trial. 18+ only.", label: "spam" },

  // Ham
  { text: "Go until jurong point, crazy.. Available only in bugis n great world la e buffet... Cine there got amore wat...", label: "ham" },
  { text: "Ok lar... Joking wif u oni...", label: "ham" },
  { text: "U dun say so early hor... U c already then say...", label: "ham" },
  { text: "Nah I don't think he goes to usf, he lives around here though", label: "ham" },
  { text: "Even my brother is not like to speak with me. They treat me like aids patent.", label: "ham" },
  { text: "As per your request 'Melle Melle (Oru Minnaminunginte Nurungu Vettam)' has been set as your callertune for all Callers.", label: "ham" },
  { text: "I'm gonna be home soon and i don't want to talk about this stuff anymore tonight, k? I've cried enough today.", label: "ham" },
  { text: "I've been searching for the right words to thank you for this breather. I promise i wont take your help for granted.", label: "ham" },
  { text: "I HAVE A DATE ON SUNDAY WITH WILL!!", label: "ham" },
  { text: "Oh k...i'm watching here:)", label: "ham" },
  { text: "Eh u remember how 2 spell his name... Yes i did. He v naughty make until i v wet.", label: "ham" },
  { text: "Fine if that's the way u feel. That's the way its gota b", label: "ham" },
  { text: "Is that seriously how you spell his name?", label: "ham" },
  { text: "I'm going to try for 2 months ha ha only joking", label: "ham" },
  { text: "So I pay first lar... Then when is da stock comin...", label: "ham" },
  { text: "Aft i finish my lunch then i go str down lor. Ard 3 smth lor. U finish ur lunch already?", label: "ham" },
  { text: "Ffffffffff. Alright no way I can meet up with you sooner?", label: "ham" },
  { text: "Just forced myself to eat a slice. I'm really not hungry tho. This sucks. Mark is getting worried.", label: "ham" },
  { text: "Lol your always so convincing.", label: "ham" },
  { text: "Did you catch the bus ? Are you frying an egg ? Did you make a tea? Are you eating your mom's left over dinner ? Do you feel my Love ?", label: "ham" },
  { text: "Can you grab coffee on the way to the office?", label: "ham" },
  { text: "Meeting got pushed to 3 PM. Let me know if that works.", label: "ham" }
];
