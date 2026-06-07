FROM maven:3.9-eclipse-temurin-17 AS build
WORKDIR /app
COPY pom.xml .
COPY discovery-service ./discovery-service
COPY gateway-service ./gateway-service
COPY user-service ./user-service
COPY loan-service ./loan-service
COPY payment-service ./payment-service
COPY notification-service ./notification-service

RUN mvn clean package -DskipTests -pl notification-service -am

FROM eclipse-temurin:17-jre-alpine
WORKDIR /app
COPY --from=build /app/notification-service/target/*.jar app.jar
EXPOSE 8084
ENTRYPOINT ["java", "-jar", "app.jar"]
