/** 규칙 결과 타입은 @chagok/domain의 `DomainResult`예요. 연산 코드에서는 예전 이름(`OpResult`)으로 써요 */
export {
  fail,
  fieldError,
  ok,
  type DomainFailure as OpFailure,
  type DomainResult as OpResult,
} from "@chagok/domain";
