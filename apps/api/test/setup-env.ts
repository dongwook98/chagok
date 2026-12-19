import { testDatabaseUrl } from "./test-env";

// PrismaService가 DATABASE_URL을 읽으니까 테스트 프로세스에서는 테스트 DB를 가리키게 해요
process.env.DATABASE_URL = testDatabaseUrl();
