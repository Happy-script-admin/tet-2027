// FILE SINH TỰ ĐỘNG bởi scripts/build-puzzles.mjs – KHÔNG sửa tay (sửa data/puzzles.source.json rồi chạy lại).
// Đáp án chỉ lưu dạng băm SHA-256 (salt 'hlx-guess-v1:' + normalizeVN(đáp án)).
// difficulty: độ khó 1–5, dùng để điều chỉnh ngân hàng câu hỏi theo Lucky.
// hint: số từ (hiện sẵn); mask: chữ cái đầu + số chữ (hiện khi dùng gợi ý, −10 điểm); altHashes: các đáp án chấp nhận khác.
export const PUZZLES = [
  {
    "id": "p01",
    "clue": "🌸🍑",
    "imageKey": "guess_1",
    "hint": "2 từ",
    "mask": "H·· Đ··",
    "answerHash": "ae536a4fba2ad50efd382dc150107dee129752391c37f03685711947f4eae86e",
    "altHashes": [
      "24d148375d3e5bf77c06b9e2ed92834666e3cf071d59251a168131cc42aff3c4",
      "8a10216709f7e61ed8a997ddff3eba674fbf9d7fa64ef2f8d846b4ba225a914f"
    ],
    "difficulty": 1
  },
  {
    "id": "p02",
    "clue": "🧨🌸",
    "imageKey": "guess_2",
    "hint": "2 từ",
    "mask": "P··· H··",
    "answerHash": "0cba4bde69bc15f0fae10eac41b45cc966d910e1c46840bbc30ed85f7de44a92",
    "altHashes": [
      "cc9549f6b8bf9a3cfc9d92b8c36663d128bf5e9a9ce47f9a1a7e4db8084b5297"
    ],
    "difficulty": 2
  },
  {
    "id": "p03",
    "clue": "🕛🎆",
    "imageKey": "guess_3",
    "hint": "2 từ",
    "mask": "G··· T···",
    "answerHash": "36d0e77a6feea5ca13c1929faa905ea972dc5807f78088bb1cf27df9437a7355",
    "altHashes": [
      "0e0ebc0c251499a57889a03a087f7ad186d67952c3c1c252c418a184e061f195",
      "5805b7f6c22cdcdf4f437443effd4fcb6463e7ba4e071457cad409906d330904",
      "6082869a3ecea30c459a71e9f6230bb833bcc714ade9af5c2797ca0a420f6e13"
    ],
    "difficulty": 1
  },
  {
    "id": "p04",
    "clue": "🍽️5️⃣🍎",
    "imageKey": "guess_4",
    "hint": "3 từ",
    "mask": "M·· N·· Q··",
    "answerHash": "1ea07760736608232208f0022aff49506a1cef514804c761afd9b5552267ac9f",
    "altHashes": [
      "96b4ccd0be44facb501c0ebefc64ca6c628155759aba323c5a75df1f5f8d16cd",
      "df6aa50f04457ed4531ba912b454f60ba82a66fb7387f59efcc652c764819248",
      "e70c55260c4946fd1aa832d8482c917eb800ad31dd8080a04f976a3d80be1293"
    ],
    "difficulty": 4
  },
  {
    "id": "p05",
    "clue": "🟡🌼🌳",
    "imageKey": "guess_5",
    "hint": "2 từ",
    "mask": "H·· M··",
    "answerHash": "7c1586f665abd3a1b4c13008bf1d5be1ce14f3589c8750738de6d482be23f101",
    "altHashes": [
      "3ccc782910a80137a2829a27eb7b0bd3c4b0913d164092e6d577271dff9b2f6f",
      "47440b02c3e39336d5aa5e75c6f87944f4f2b6643397422231d6a6b055cdd9ff",
      "6a01573d0153d879ccb80dee173a08008e973b157d51d1e0ce17b595db9654ee",
      "964cf8302b65715fb5e5b549d0846edf239645286b71636539dd6a815d28022d",
      "9c2d139042e02bb814494dc075e994a1959646e76adce3b3c51dca6259489600",
      "a663fe8b4f6a30ddf95f11f76d19a4aafedd482019bb43aedb4f3bd6e5c355cf",
      "ac8c87f8128db825eafea279311107746ff9bd3d1f437371422df4de4eba62e8",
      "fd9e880276ab57a7b153b86405b8c05f29f2b2222e96e3ce25b9e231582f9c15",
      "ff96be2ca88135827d0a8118951f5796404124fa3e4da0d08a61c74592b76788"
    ],
    "difficulty": 1
  },
  {
    "id": "p06",
    "clue": "💃🦁",
    "imageKey": "guess_6",
    "hint": "2 từ",
    "mask": "M·· L··",
    "answerHash": "0ba0b09ace08ff0a7395cbf0899f22d6dadc03abddd185df8109bd116c777ae7",
    "altHashes": [
      "03961c3615563777b73b2dea75507645ced50f8a5b72ed60cf958d60d405d4cf",
      "16438f85ce643d6a381fa92132ccc6d56895fde39e022ec0e94157a4b033a531",
      "7463d17927a6e79f41bf69283aa54bfb4d7555d614cc36b47331986bfe24a266",
      "a5bd872cb577c944e87cbff232251ddc865d34ee53dadfdde86c3193e8f208e1",
      "f2138f31e751a0846be362ae32c5276e44355fdda2b6f4ec6906d8ab0e6dc9ab"
    ],
    "difficulty": 2
  },
  {
    "id": "p07",
    "clue": "👚📏",
    "imageKey": "guess_7",
    "hint": "2 từ",
    "mask": "Á· D··",
    "answerHash": "7da62232c3b85644a37d241bbd31ed6d14d179df4eca185d4a11721511bb4a84",
    "altHashes": [
      "2b1a9b3957196a2dc84ad17f50d70c4b24eb7b583dba1994ae0311b3d50fcd91"
    ],
    "difficulty": 1
  },
  {
    "id": "p08",
    "clue": "🏡🚌",
    "imageKey": "guess_8",
    "hint": "2 từ",
    "mask": "V· Q··",
    "answerHash": "bffeab7f86697ea7e2b1104cd9f37d679ade715bd368abd4f7679d951b74efb8",
    "altHashes": [
      "82a651f3ff9fc7fc4a1bcb943070a644551971ffc3b7f0cc085206927f0e79a4",
      "ab16299d7863ff665860072811ae66634c4d612fdf235e0e5418d61d79d37b14",
      "b38bb9e0e7043180a66b6744a709f506f3050e146bf5ee383f31fb95fb36b4e6"
    ],
    "difficulty": 4
  },
  {
    "id": "p09",
    "clue": "📅🐐",
    "hint": "2 từ",
    "mask": "N·· M··",
    "answerHash": "f6c73153e6b503c9eae43cac5f8ae37a05be446450b6b9e7df75065d1f034c3b",
    "altHashes": [
      "64349b4f9d4dd734a08867c836732708c597f28a5b0cd5050b358687e415e57a",
      "6d18819287a22820334e78f7ae9e87ab7912ea7ace311a794d29a0aed6705751",
      "7c40c22c730e6cdf17e553c37e211d88ecff33cfff54894145fbbc83718bebd2",
      "ae755e8e0cbe1b7a7ccb7ef085432a0865984b743ed3d10ae5570f85ee5dfd34",
      "d14f27de9501bbe1f7ace2ae0fda867fd7cd8d9ee1b36bbcb6d3cf470048ac54"
    ],
    "difficulty": 5
  },
  {
    "id": "p10",
    "clue": "🍉",
    "hint": "2 từ",
    "mask": "D·· H··",
    "answerHash": "a985ca549c3bbd592f15c6d19bc5fe2f8c2dd767cafabcf1ae315ba5c8ba6e68",
    "altHashes": [
      "e1495fd9a85500abf5890a9a4876c6f64d4aa0f339bef3f047a7fb7727675224"
    ],
    "difficulty": 1
  },
  {
    "id": "p11",
    "clue": "🟩🍰♨️",
    "hint": "2 từ",
    "mask": "B··· C····",
    "answerHash": "0534e745bf1c0e819f637dccda612b2033e1a87877753884ae16eadd74d6a7f1",
    "altHashes": [
      "171768f689585567cb4456aca623d0f30519875c5f1c38f9534f169f2c9b5b0c",
      "5ae6269d6469bb03bb836c695485309063a8691520ceefeb9ddc2b7ec25f0dad",
      "b6b8e2c2cc39edb2175c7603d781dfa1e311461d4daef1c8ccf4a5a20001ebc1"
    ],
    "difficulty": 2
  },
  {
    "id": "p12",
    "clue": "🧧💸",
    "hint": "2 từ",
    "mask": "L· X·",
    "answerHash": "2dfa8e49bbda499144aaa7b6573ccc94287f70a28376bb5a2e44c7746f383159",
    "altHashes": [
      "0a429607dd304ef5109ee04ecca6ed22967c83828d1ca67281d1f9cf18bbc611",
      "23271375cf80258a9f53ebd824928d75db881ac89ff8d6e75bda009d2834af7c",
      "32e9e3eb3a4224e8057c720341d4ba2b35a83f8628bf864a72879c010f56e9af",
      "5e6355101f8a4a263463d191a51ede58a81a5bad711da18bcd20539ed0f7e70c",
      "8323db0b26916b98a5de4168458b3f659373c4c9a7edb470e0e96725956071d3",
      "8a6ddb7188725eb96b92dcf1a54d2ecb0ffdc9251f3680dd38e60e6a865bfbc4",
      "d08a7393ac866cafbdb4e343593b82cc31ff9aa372675cc0c3106f834c1ac3b6"
    ],
    "difficulty": 1
  },
  {
    "id": "p13",
    "clue": "🏮",
    "hint": "2 từ",
    "mask": "Đ·· L···",
    "answerHash": "b017c12c6f18ee7d346bebb3317576d3ee7db1723bb351c9546dbc17d02dbdf7",
    "altHashes": [
      "07d7cb26c7b02ae61ffc352cf4e081619d5ab585114b3eb25135a4d5bc754fc4",
      "1dbed00c9438ff7d68da947b6a2fac9b56c0378251b0d321ed14926bc02cdfea",
      "c18be8ecbdab2bfc8808d158dd20e8a79293cbef4be26541daf96706af51b075"
    ],
    "difficulty": 1
  },
  {
    "id": "p14",
    "clue": "🌱🌸☀️",
    "hint": "2 từ",
    "mask": "M·· X···",
    "answerHash": "148aed3965d2e38eb2994d1c85f82277f42d5c0c14ba7bd2f363a6235955aa42",
    "altHashes": [
      "0f2cd9ca833944a9fb1061eda4bf4d938208aff6b0df87d177f586220ad397a8",
      "8c5b4bf5fee2c45c885096d335b7e2ba1bd423426e9ad56e44c764dfeeb44a37",
      "90b55086f203a8fdc5feee4ebf3ede4630b1ead83a85fb6230eac9d565aea310",
      "99ef137d5817ba4154988a8a5c2f0b6617b3f0fdf12ba41733aedc5d6a249b5f"
    ],
    "difficulty": 2
  },
  {
    "id": "p15",
    "clue": "📜↔️📜",
    "hint": "2 từ",
    "mask": "C·· Đ··",
    "answerHash": "99cddd74bdce23a2215e6bf98f812bff3a4c6467346189ae1dca9f66caa0f1c7",
    "altHashes": [
      "90b9ed48e10ff7b0aa55d5fd5c356bd18bbbf32ed7ad3b842c03c0b1282b1c47"
    ],
    "difficulty": 4
  },
  {
    "id": "p16",
    "clue": "🏠🧹",
    "hint": "2 từ",
    "mask": "D·· N··",
    "answerHash": "4343b9872aed85f35bbfe1a9be977486e2fe6c365c84fa5f530de1153e800927",
    "altHashes": [
      "0e2e735a6c07f7da8c366a7c80516db9770b4c5d32f7ba61a503aad10c9759fb",
      "2bef57c4fac7f408d6711f47b97b38d701ac0e9aa6df5e82a2ea4d77c2b840df",
      "3049ce9f2a71c9934703dd4086e5f047c92e1f6bbd584629c3b64f29435db618",
      "3948cd4ee538c575171b6a7b42dbc305f99aee3d326a842e6616d494ce8ec464",
      "5b4da0a8bd6d159d38ab5c836442313edf14dd62173b047ebd71141ad531dca6",
      "693851044e5d262552ed1c0bf23ce2310da5cdf8ca123674e55ac6dd7295f0bc",
      "90b51ee2f4086a094fdc3f2f13b58e05213df8e2aaf7098daa042020205f16f3",
      "a8f33bf89d8d2db6c9d743f70dd3c23451564da3590baecc3c69dd9f04a1576e",
      "b2c93623efbfe4ff9b6b509d660dda0103287a60d9ec2d375a81d60db9e77456"
    ],
    "difficulty": 2
  },
  {
    "id": "p17",
    "clue": "💨🌍",
    "hint": "2 từ",
    "mask": "X··· Đ··",
    "answerHash": "599e48c1938b4c577e26d862f7be7f5b0ade4fb00b67bfaa10cc000f3f659918",
    "altHashes": [
      "2e21ffc51adb0196ab3b1f421e53b6c330701802ed1fd80931efd3136cd6624a",
      "b13ca38af8b139f9fb76178ab78443d61ea4b7d4b72f04b2bf2f1ed043989867",
      "d37b368fa5d15d4c10476b8e0ab61e7a6a55bf7156949af2111530a0d04839a2"
    ],
    "difficulty": 5
  },
  {
    "id": "p18",
    "clue": "✋🌿",
    "hint": "2 từ",
    "mask": "H·· L··",
    "answerHash": "459da7da5b323540965bf003a03532af454e7350d32b9097fa4cd959c53d1b75",
    "altHashes": [
      "d71a5a649657652cfa4b0953108238baa01c58e060efa3bab9c9a93b896a1c52"
    ],
    "difficulty": 2
  }
];
export default PUZZLES;
