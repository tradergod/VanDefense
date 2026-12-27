# 라스트 캠퍼 : 아빠가 갈게

캠핑카를 몰고 좀비가 지배하는 일곱 도시를 가로지르며 막내딸을 찾아가는 안드로이드용 가로 화면 디펜스 게임입니다. 캠핑카는 정해진 길을 따라 알아서 달리고, 플레이어는 위아래로 끌어 피하면서 길을 막은 둥지를 태우고, 길의 끝에서 랜드마크에 자리 잡은 거대 괴물과 싸웁니다.

![라스트 캠퍼](tools/store/feature_1024x500.png)

## 설치
[최신 릴리즈](https://github.com/tradergod/VanDefense/releases/latest)에서 `LastCamper-v*.apk`를 받아 설치합니다. 안드로이드 8.0 이상이 필요합니다.

새 버전이 나오면 앱 첫 화면에 안내가 뜨고, **지금 업데이트**를 누르면 앱이 받아서 설치 화면을 엽니다. 설정의 **업데이트 확인**으로 직접 확인할 수도 있습니다. 진행 기록은 그대로 남습니다.

## 구성
| 위치 | 내용 |
|---|---|
| `app/src/main/assets/www` | 게임 본체 (WebGL2, 외부 라이브러리 없음) |
| `app/src/main/assets/www/3d.html` | 3D로 달리는 서울, 도쿄, 시드니. 규칙과 화면 단추는 본편과 같은 코드를 쓰고 기록만 따로 저장 |
| `app/src/main/java` | 게임을 띄우는 안드로이드 껍데기 |
| `app/src/github` | 앱 내 업데이트 (GitHub 배포판 전용) |
| `app/src/play` | 스토어용. 인터넷과 설치 권한이 없음 |
| `tools/3d` | 3D 모형을 깎는 도구(`bake.js`)와 개발용 확인 명령(`dev.js`) |
| `docs` | 스토리, 기획, 출시 준비 문서, 시안집 |
| `tools` | 규칙 시험, 밸런스 시험, 개발 서버, 릴리즈 |

## 개발
```sh
node tools/serve.js      # http://localhost:5177 에서 바로 실행. 3D는 /3d.html, 확인 명령은 /3d.html?dev
node tools/3d/bake.js [이름]  # 3D 모형 다시 만들기
node tools/test.js       # 게임 규칙 시험
bash tools/test-update.sh  # 업데이트 내려받기 시험
```

## 새 버전 내기
1. `app/build.gradle`의 `versionCode`를 1 올리고 `versionName`을 바꿉니다.
2. `CHANGELOG.md` 맨 위에 그 버전의 바뀐 점을 적고 커밋합니다.
3. `bash tools/release.sh`를 실행합니다. 시험, 서명 빌드, 태그, 릴리즈까지 한 번에 하며, 끝나면 설치된 앱에 업데이트가 나타납니다.

서명 키(`lastcamper-release.jks`)와 `keystore.properties`는 저장소에 없습니다. 이 키로 서명한 APK만 기존 앱 위에 설치되므로 잃어버리면 업데이트를 낼 수 없습니다.

글꼴은 Noto Sans KR(SIL OFL 1.1), 그림은 SDXL Base 1.0으로 생성했습니다.
