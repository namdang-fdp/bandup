package com.bandupcontract;

import org.mapstruct.Mapper;
import org.mapstruct.Mapping;
import org.springframework.stereotype.Service;

@Service
record ContractService(ContractMapper mapper) {
    ContractView sample() {
        return mapper.map(new Source("Demo"));
    }
}

record Source(String name) {}

record ContractView(String displayName) {}

@Mapper(componentModel = "spring")
interface ContractMapper {
    @Mapping(target = "displayName", source = "name")
    ContractView map(Source source);
}
